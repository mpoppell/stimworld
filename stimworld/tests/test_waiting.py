"""Waiting clears itself: on a thing once you have it (and comes back if it's back on the wish list)."""

from .test_access_levels import house  # noqa: F401  (a fixture)
from .test_connections import meeting, task, thing


def waiting(engine, end):
    return bool(engine.db.one("SELECT waiting FROM items WHERE id = ?", (end[1],))["waiting"])


def wait_on(engine, a, b):
    engine.work.links.add("dependency", a[1], end=b)


def test_waiting_on_a_thing_clears_once_you_have_it(engine):
    hang, gate = task(engine, "Hang the gate"), thing(engine, "Gate", status="wishlist")
    wait_on(engine, hang, gate)
    assert waiting(engine, hang)
    engine.register.update(gate[1], {"status": "owned"})
    assert not waiting(engine, hang)


def test_back_on_the_wish_list_waits_again(engine):
    hang, gate = task(engine, "Hang the gate"), thing(engine, "Gate", status="wishlist")
    wait_on(engine, hang, gate)
    engine.register.update(gate[1], {"status": "owned"})
    engine.register.update(gate[1], {"status": "wishlist"})
    assert waiting(engine, hang)


def test_ticking_it_off_a_to_get_list_counts(engine):
    hang, gate, trip = task(engine, "Hang the gate"), thing(engine, "Gate", status="wishlist"), task(engine, "Trip to Bunnings")
    wait_on(engine, hang, gate)
    row = engine.work.connections.add("get", trip, gate)
    engine.work.connections.tick(row["id"], True)
    assert not waiting(engine, hang)
    engine.work.connections.tick(row["id"], False)
    assert waiting(engine, hang)


def test_a_thing_you_already_have_doesnt_make_it_wait(engine):
    hang, drill = task(engine, "Hang the gate"), thing(engine, "Drill", status="owned")
    wait_on(engine, hang, drill)
    assert not waiting(engine, hang)


def test_still_waits_while_something_else_is_still_needed(engine):
    hang, gate, hinges = task(engine, "Hang the gate"), thing(engine, "Gate", status="wishlist"), task(engine, "Buy hinges")
    wait_on(engine, hang, gate)
    engine.work.links.add("dependency", hang[1], hinges[1])
    engine.register.update(gate[1], {"status": "owned"})
    assert waiting(engine, hang)
    engine.work.complete(hinges[1])
    assert not waiting(engine, hang)


def test_waiting_set_by_hand_stays(engine):
    hang, gate = task(engine, "Hang the gate"), thing(engine, "Gate", status="owned")
    engine.work.set_markers(hang[1], {"waiting": True})
    wait_on(engine, hang, gate)
    engine.register.update(gate[1], {"status": "lent"})
    assert waiting(engine, hang)


def test_waiting_on_a_meeting_still_waits(engine):
    hang, standup = task(engine, "Hang the gate"), meeting(engine, "Standup")
    wait_on(engine, hang, standup)
    assert waiting(engine, hang)


# ----- waiting on a meeting: asked when it ends -----

from .conftest import run  # noqa: E402


def booked(engine, title, start, end):
    m = meeting(engine, title)
    engine.db.run("UPDATE meetings SET start = ?, end = ? WHERE id = ?", (start, end, m[1]))
    return m


def asked(engine):
    return [(a["task_title"], a["meeting_title"]) for a in engine.state()["meeting_asks"]]


def phones(engine):
    return [c[2] for c in engine.ha.calls if c[0] == "notify"]


def test_when_the_meeting_ends_it_asks_once(engine, clock):
    engine.work.update_settings({"notify_targets": ["notify.mobile_app_phone"]})
    hang, plan = task(engine, "Hang the gate"), booked(engine, "Planning", "2026-12-07T11:00:00+11:00", "2026-12-07T11:30:00+11:00")
    wait_on(engine, hang, plan)
    run(engine.tick())
    assert asked(engine) == [] and not phones(engine)  # 10am: not over yet
    clock.set(2026, 12, 7, 11, 31)
    run(engine.tick())
    run(engine.tick())
    assert asked(engine) == [("Hang the gate", "Planning")]
    sent = phones(engine)
    assert len(sent) == 1 and sent[0]["message"] == "Planning has ended. Can Hang the gate go ahead?"
    assert [a["action"] for a in sent[0]["data"]["actions"]][0].startswith("STIMWORLD_MET_READY_")


def test_ready_lets_it_go_ahead_once_however_its_answered(engine, clock, client):
    hang, plan = task(engine, "Hang the gate"), booked(engine, "Planning", "2026-12-07T11:00:00+11:00", "2026-12-07T11:30:00+11:00")
    wait_on(engine, hang, plan)
    clock.set(2026, 12, 7, 11, 31)
    run(engine.tick())
    cid = engine.state()["meeting_asks"][0]["connection_id"]
    run(engine.handle_event("mobile_app_notification_action", {"action": f"STIMWORLD_MET_READY_{cid}"}))
    assert client.post(f"/api/connections/{cid}/met", json={"ready": True}).status_code == 200  # Today's card too: no harm
    assert not waiting(engine, hang) and asked(engine) == []


def test_still_waiting_on_a_one_off_meeting_isnt_asked_again(engine, clock, client):
    hang, plan = task(engine, "Hang the gate"), booked(engine, "Planning", "2026-12-07T11:00:00+11:00", "2026-12-07T11:30:00+11:00")
    wait_on(engine, hang, plan)
    clock.set(2026, 12, 7, 11, 31)
    run(engine.tick())
    cid = engine.state()["meeting_asks"][0]["connection_id"]
    client.post(f"/api/connections/{cid}/met", json={"ready": False})
    clock.advance(days=1)
    run(engine.tick())
    assert waiting(engine, hang) and asked(engine) == []


def test_a_recurring_meeting_asks_again_after_the_next_one(engine, clock, client):
    hang, standup = task(engine, "Hang the gate"), booked(engine, "Standup", "2026-12-07T11:00:00+11:00", "2026-12-07T11:15:00+11:00")
    wait_on(engine, hang, standup)
    clock.set(2026, 12, 7, 11, 20)
    run(engine.tick())
    cid = engine.state()["meeting_asks"][0]["connection_id"]
    client.post(f"/api/connections/{cid}/met", json={"ready": False})
    # the calendar moves the series on to tomorrow's
    engine.work.meetings._times(standup[1], {"start": "2026-12-08T09:00:00+11:00", "end": "2026-12-08T09:15:00+11:00"})
    run(engine.tick())
    assert asked(engine) == []
    clock.set(2026, 12, 8, 9, 20)
    run(engine.tick())
    assert asked(engine) == [("Hang the gate", "Standup")]


def test_a_meeting_that_ended_before_the_wait_isnt_asked_about(engine, clock):
    hang, plan = task(engine, "Hang the gate"), booked(engine, "Planning", "2026-12-06T09:00:00+11:00", "2026-12-06T09:30:00+11:00")
    wait_on(engine, hang, plan)
    run(engine.tick())
    assert asked(engine) == []


def test_assigned_accounts_dont_get_the_question(engine, clock, house):
    hang, plan = task(engine, "Hang the gate"), booked(engine, "Planning", "2026-12-07T11:00:00+11:00", "2026-12-07T11:30:00+11:00")
    wait_on(engine, hang, plan)
    clock.set(2026, 12, 7, 11, 31)
    run(engine.tick())
    assert house["em"].get("/api/state").json().get("meeting_asks") in (None, [])
    assert house["em"].post("/api/connections/1/met", json={"ready": True}).status_code == 403


def test_a_health_task_waiting_on_a_meeting_is_a_task_in_the_question(engine, clock):
    engine.work.update_settings({"notify_targets": ["notify.mobile_app_phone"]})
    engine.ha.add_browser("work_laptop")
    hang, plan = task(engine, "See the specialist"), booked(engine, "Planning", "2026-12-07T11:00:00+11:00", "2026-12-07T11:30:00+11:00")
    engine.db.run("UPDATE items SET health = 1 WHERE id = ?", (hang[1],))
    wait_on(engine, hang, plan)
    clock.set(2026, 12, 7, 11, 31)
    run(engine.tick())
    sent = [c[2] for c in engine.ha.calls if c[0] in ("notify", "html5") and "message" in c[2]]
    assert sent and all("specialist" not in str(s) for s in sent)
    assert any("Can A task go ahead?" in s["message"] for s in sent)
