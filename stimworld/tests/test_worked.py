"""Worked records: each stretch of a timer on a task, from the timer's own entries, for the calendar."""


def start(client, item_id):
    assert client.post("/api/timer/start", json={"mode": "pomodoro", "item_id": item_id}).status_code == 200


def stop(client):
    assert client.post("/api/timer/stop").status_code == 200


def worked(client):
    return client.get("/api/state").json()["worked"]


def test_a_timer_run_is_a_worked_record(engine, clock, client):
    t = engine.work.create_item({"title": "UAT", "streams": ["chores"]})["id"]
    clock.set(2026, 12, 7, 10, 5)
    start(client, t)
    clock.set(2026, 12, 7, 10, 25)
    stop(client)
    (w,) = worked(client)
    assert w["item_id"] == t and w["start"].startswith("2026-12-07T10:05") and w["end"].startswith("2026-12-07T10:25")


def test_the_running_one_has_no_end(engine, clock, client):
    t = engine.work.create_item({"title": "UAT", "streams": ["chores"]})["id"]
    start(client, t)
    clock.advance(minutes=5)
    (w,) = worked(client)
    assert w["item_id"] == t and w["end"] is None


def test_a_deleted_task_leaves_no_record(engine, clock, client):
    t = engine.work.create_item({"title": "UAT", "streams": ["chores"]})["id"]
    start(client, t)
    clock.advance(minutes=10)
    stop(client)
    assert client.post(f"/api/items/{t}/delete").status_code == 200
    assert worked(client) == []


def test_past_midnight_stays_on_its_start_day(engine, clock, client):
    t = engine.work.create_item({"title": "Late", "streams": ["chores"]})["id"]
    clock.set(2026, 12, 7, 23, 50)
    start(client, t)
    clock.set(2026, 12, 8, 0, 15)
    stop(client)
    (w,) = worked(client)
    assert w["start"].startswith("2026-12-07T23:50") and w["end"].startswith("2026-12-08T00:15")


def test_a_timer_with_no_task_is_not_a_record(engine, clock, client):
    assert client.post("/api/timer/start", json={"mode": "pomodoro"}).status_code == 200
    clock.advance(minutes=5)
    assert worked(client) == []
