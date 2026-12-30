"""Time blocks that track themselves: at a block's time Stimworld asks, Start runs a pomodoro on the task, later blocks move back
while a task is still being timed, Skip sends it to the end of the day, and work stops at the end of working hours."""
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from .conftest import run
from .test_access_levels import house  # noqa: F401  (the accounts fixture)

TZ = ZoneInfo("Australia/Melbourne")
PHONE = "notify.mobile_app_matthew_s_s26_ultra"


def setup(engine):
    engine.work.update_settings({"notify_targets": [PHONE]})
    engine.agenda.events = []


def block(engine, title, at, minutes=30, stream="projects", day="2026-12-07"):
    item = engine.work.create_item({"title": title, "streams": [stream], "planned_day": day, "estimate": minutes})
    engine.work.update_item(item["id"], {"planned_time": at})
    return item["id"]


def meeting(title, start, minutes):
    h, m = (int(x) for x in start.split(":"))
    s = datetime(2026, 12, 7, h, m, tzinfo=TZ)
    return {"id": title, "calendar": "calendar.wrk", "context": "work", "title": title, "all_day": False,
            "start": s.isoformat(), "end": (s + timedelta(minutes=minutes)).isoformat()}


def asks(engine):
    return [(c[2]["title"], [a["action"] for a in c[2]["data"]["actions"]]) for c in engine.ha.calls if c[0] == "notify" and "title" in c[2]]


def at(engine, clock, hhmm):
    h, m = (int(x) for x in hhmm.split(":"))
    clock.set(2026, 12, 7, h, m)
    run(engine.tick())


def when(engine, item_id):
    i = engine.work.item(item_id)
    return (i["planned_day"], i["planned_time"])


def test_it_asks_once_when_a_block_starts(engine, clock):
    setup(engine)
    a = block(engine, "Write the spec", "10:00")
    at(engine, clock, "09:59")
    assert asks(engine) == []
    at(engine, clock, "10:00")
    assert asks(engine) == [("Stimworld · Write the spec starts now", [f"STIMWORLD_BLOCK_START_{a}", f"STIMWORLD_BLOCK_SKIP_{a}"])]
    at(engine, clock, "10:01")
    assert len(asks(engine)) == 1
    assert engine.timer.state is None or engine.timer.state.get("status") in (None, "idle")  # nothing timed without Start


def test_start_runs_a_pomodoro_on_the_task_from_now(engine, clock):
    setup(engine)
    a = block(engine, "Write the spec", "10:00")
    at(engine, clock, "10:05")
    run(engine.notification_action(f"STIMWORLD_BLOCK_START_{a}"))
    state = engine.timer.state
    assert (state["mode"], state["item_id"], state["status"]) == ("pomodoro", a, "running")
    assert when(engine, a) == ("2026-12-07", "10:05")


def test_while_a_task_is_timed_later_blocks_move_back_past_meetings(engine, clock):
    setup(engine)
    a, b, c = block(engine, "A", "10:00"), block(engine, "B", "10:30"), block(engine, "C", "11:00", 60)
    engine.agenda.events = [meeting("Stand-up", "11:30", 30)]
    at(engine, clock, "10:00")
    run(engine.notification_action(f"STIMWORLD_BLOCK_START_{a}"))
    at(engine, clock, "10:45")
    assert when(engine, b) == ("2026-12-07", "10:45")
    assert when(engine, c) == ("2026-12-07", "12:00")  # 11:15 to 12:15 would cross the stand-up


def test_a_work_block_pushed_past_working_hours_goes_to_the_next_work_day(engine, clock):
    setup(engine)
    a, d = block(engine, "A", "15:00", 60), block(engine, "D", "16:00", 60)
    at(engine, clock, "15:00")
    run(engine.notification_action(f"STIMWORLD_BLOCK_START_{a}"))
    at(engine, clock, "16:30")
    assert when(engine, d) == ("2026-12-08", "09:00")


def test_skip_sends_it_to_the_end_of_the_day(engine, clock):
    setup(engine)
    a, b, c = block(engine, "A", "10:00"), block(engine, "B", "11:00"), block(engine, "C", "13:00")
    at(engine, clock, "10:00")
    run(engine.notification_action(f"STIMWORLD_BLOCK_SKIP_{a}"))
    assert when(engine, a) == ("2026-12-07", "13:30")
    assert when(engine, b) == ("2026-12-07", "11:00")


def test_finishing_asks_the_next_block_now_or_offers_it_early(engine, clock):
    setup(engine)
    a, b, c = block(engine, "A", "10:00"), block(engine, "B", "10:30"), block(engine, "C", "13:00")
    at(engine, clock, "10:00")
    run(engine.notification_action(f"STIMWORLD_BLOCK_START_{a}"))
    at(engine, clock, "10:40")  # B moved to 10:40
    run(engine.item_action(a, "complete"))
    at(engine, clock, "10:41")
    assert asks(engine)[-1] == ("Stimworld · B starts now", [f"STIMWORLD_BLOCK_START_{b}", f"STIMWORLD_BLOCK_SKIP_{b}"])
    run(engine.notification_action(f"STIMWORLD_BLOCK_START_{b}"))
    run(engine.item_action(b, "complete"))
    at(engine, clock, "11:00")
    assert asks(engine)[-1] == ("Stimworld · Next: C at 1:00 PM", [f"STIMWORLD_BLOCK_NOW_{c}", f"STIMWORLD_BLOCK_WAIT_{c}"])
    run(engine.notification_action(f"STIMWORLD_BLOCK_NOW_{c}"))
    assert engine.timer.state["item_id"] == c and when(engine, c) == ("2026-12-07", "11:00")


def test_the_end_of_working_hours_stops_a_work_task(engine, clock):
    setup(engine)
    a = block(engine, "A", "16:30", 60)
    at(engine, clock, "16:30")
    run(engine.notification_action(f"STIMWORLD_BLOCK_START_{a}"))
    at(engine, clock, "17:00")
    assert (engine.timer.state or {}).get("status", "idle") == "idle"
    assert when(engine, a) == ("2026-12-08", "09:00")  # asked again first thing


def test_a_health_task_is_not_named_off_stimworld(engine, clock):
    setup(engine)
    a = block(engine, "Book the psych", "10:00", stream="chores")
    engine.db.run("UPDATE items SET health = 1 WHERE id = ?", (a,))
    at(engine, clock, "10:00")
    assert asks(engine)[0][0] == "Stimworld · A task starts now"


def test_the_screen_shows_the_ask_and_can_answer_it(engine, clock, client):
    setup(engine)
    a = block(engine, "Write the spec", "10:00")
    at(engine, clock, "10:00")
    assert client.get("/api/state").json()["block_ask"] == {"kind": "ask", "id": a}
    assert client.post(f"/api/blocks/{a}/start").status_code == 200
    assert client.get("/api/state").json()["block_ask"] is None
    assert engine.timer.state["item_id"] == a
    assert client.post(f"/api/blocks/{a}/dance").status_code == 400


def test_an_assigned_account_never_sees_the_ask(house, app, clock):
    engine = app.state.engine
    setup(engine)
    engine.work.update_item(house["mine"]["id"], {"planned_day": "2026-12-07", "planned_time": "10:00"})
    block(engine, "Pops's own", "10:00")
    at(engine, clock, "10:00")
    assert house["pops"].get("/api/state").json()["block_ask"] is not None
    assert house["em"].get("/api/state").json()["block_ask"] is None


def cleared(engine):
    return sum(1 for c in engine.ha.calls if c[0] == "notify" and c[2].get("message") == "clear_notification"
               and c[2].get("data", {}).get("tag") == "stimworld_block")


def test_starting_the_task_another_way_settles_the_question(engine, clock, client):
    setup(engine)
    a = block(engine, "Write the spec", "10:00")
    at(engine, clock, "10:00")
    assert engine.block_ask() == {"kind": "ask", "id": a}
    assert client.post("/api/timer/start", json={"mode": "pomodoro", "item_id": a}).status_code == 200  # from its Schedule row
    at(engine, clock, "10:01")
    assert engine.block_ask() is None and cleared(engine) == 1


def test_finishing_the_task_settles_the_question(engine, clock):
    setup(engine)
    a = block(engine, "Write the spec", "10:00")
    at(engine, clock, "10:00")
    run(engine.item_action(a, "complete"))
    at(engine, clock, "10:01")
    assert engine.block_ask() is None and cleared(engine) >= 1


def test_moving_the_task_settles_the_question(engine, clock, client):
    setup(engine)
    a = block(engine, "Write the spec", "10:00")
    at(engine, clock, "10:00")
    assert client.post("/api/plan", json={"day": "2026-12-07", "slots": [{"item": a, "time": "15:00"}]}).status_code == 200
    at(engine, clock, "10:01")
    assert engine.block_ask() is None and cleared(engine) == 1
    assert when(engine, a) == ("2026-12-07", "15:00")


def test_the_question_stays_while_it_waits_for_an_answer(engine, clock):
    setup(engine)
    a = block(engine, "Write the spec", "10:00")
    at(engine, clock, "10:00")
    at(engine, clock, "10:05")
    assert engine.block_ask() == {"kind": "ask", "id": a} and cleared(engine) == 0
