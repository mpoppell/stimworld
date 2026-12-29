"""Starting a pomodoro on a task puts it in today's Focus and on today's schedule, from now."""


def start(client, item_id):
    assert client.post("/api/timer/start", json={"mode": "pomodoro", "item_id": item_id}).status_code == 200


def view(engine, item_id):
    i = engine.work.item(item_id)
    return i["focus"], i["planned_day"], i["planned_time"]


def test_a_task_with_no_plan_joins_focus_and_the_schedule_at_now(engine, clock, client):
    t = engine.work.create_item({"title": "Sand the deck", "streams": ["chores"]})["id"]
    clock.set(2026, 12, 7, 10, 7)
    start(client, t)
    assert view(engine, t) == (True, "2026-12-07", "10:05")


def test_a_task_planned_later_today_or_another_day_moves_to_now(engine, clock, client):
    t = engine.work.create_item({"title": "Oil the hinges", "streams": ["chores"], "planned_day": "2026-12-09"})["id"]
    engine.work.update_item(t, {"planned_time": "15:00"})
    start(client, t)
    assert view(engine, t) == (True, "2026-12-07", "10:00")


def test_a_full_focus_still_schedules_it_and_says_so(engine, clock, client):
    engine.work.update_settings({"focus_cap": 1})
    a = engine.work.create_item({"title": "A", "streams": ["chores"]})["id"]
    engine.work.set_markers(a, {"focus": True})
    b = engine.work.create_item({"title": "B", "streams": ["chores"]})["id"]
    r = client.post("/api/timer/start", json={"mode": "pomodoro", "item_id": b})
    assert r.status_code == 200
    assert view(engine, b) == (False, "2026-12-07", "10:00")
    assert view(engine, a)[0] is True
    assert r.json().get("note") == "Focus is full, so B is on today's schedule but not in Focus."


def test_a_timer_with_no_task_changes_nothing(engine, client):
    before = [view(engine, i["id"]) for i in engine.work.items_for_state({}, {})]
    assert client.post("/api/timer/start", json={"mode": "timer"}).status_code == 200
    assert [view(engine, i["id"]) for i in engine.work.items_for_state({}, {})] == before


def test_stop_keeps_focus_and_puts_it_in_the_next_free_gap(engine, clock, client):
    t = engine.work.create_item({"title": "UAT", "streams": ["chores"]})["id"]
    start(client, t)
    clock.advance(minutes=20)
    assert client.post("/api/timer/stop").status_code == 200
    assert view(engine, t) == (True, "2026-12-07", "10:20")  # its planned block goes; the next free gap is now


def test_pause_takes_the_time_off_and_resume_puts_it_back_from_now(engine, clock, client):
    t = engine.work.create_item({"title": "UAT", "streams": ["chores"]})["id"]
    clock.set(2026, 12, 7, 10, 0)
    start(client, t)
    clock.set(2026, 12, 7, 10, 12)
    assert client.post("/api/timer/pause").status_code == 200
    assert view(engine, t) == (True, "2026-12-07", None)
    clock.set(2026, 12, 7, 10, 23)
    assert client.post("/api/timer/resume").status_code == 200
    assert view(engine, t) == (True, "2026-12-07", "10:20")


def test_pausing_for_a_meeting_keeps_the_time(engine, clock, client):
    t = engine.work.create_item({"title": "UAT", "streams": ["chores"]})["id"]
    start(client, t)
    engine.timer.pause_for_meeting({"id": "m1", "title": "Stand-up"})
    assert view(engine, t) == (True, "2026-12-07", "10:00")


def test_finishing_keeps_the_time(engine, clock, client):
    t = engine.work.create_item({"title": "UAT", "streams": ["chores"]})["id"]
    start(client, t)
    clock.advance(minutes=20)
    assert client.post(f"/api/items/{t}/complete").status_code == 200
    client.post("/api/timer/stop")
    assert engine.work.item(t)["planned_time"] == "10:00"


def test_switching_to_another_task_takes_the_first_ones_time_off(engine, clock, client):
    a = engine.work.create_item({"title": "A", "streams": ["chores"]})["id"]
    b = engine.work.create_item({"title": "B", "streams": ["chores"]})["id"]
    clock.set(2026, 12, 7, 10, 0)
    start(client, a)
    clock.set(2026, 12, 7, 10, 20)
    start(client, b)
    assert view(engine, b) == (True, "2026-12-07", "10:20")
    assert view(engine, a) == (True, "2026-12-07", "10:50")  # off its old time, into the next free gap after B


def test_the_tick_leaves_a_task_worked_today_alone(engine, clock, client):
    from .conftest import run
    a = engine.work.create_item({"title": "A", "streams": ["chores"]})["id"]
    b = engine.work.create_item({"title": "B", "streams": ["chores"], "planned_day": "2026-12-07", "estimate": 30})["id"]
    clock.set(2026, 12, 7, 9, 0)
    start(client, b)
    clock.set(2026, 12, 7, 9, 10)
    client.post("/api/timer/stop")
    engine.work.update_item(b, {"planned_time": "09:30"})  # put back on the day by hand
    start(client, a)
    clock.set(2026, 12, 7, 9, 40)
    run(engine.tick())
    assert view(engine, b)[2] == "09:30"
