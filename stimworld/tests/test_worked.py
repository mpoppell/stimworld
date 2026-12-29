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


def entry(engine, item_id, start, end):
    engine.db.run("INSERT INTO time_entries (item_id, kind, started_at, ended_at) VALUES (?, 'pomodoro', ?, ?)",
                  (item_id, f"2026-12-07T{start}:00+11:00", f"2026-12-07T{end}:00+11:00" if end else None))


def test_rounds_with_breaks_between_join_into_one(engine, clock, client):
    t = engine.work.create_item({"title": "UAT", "streams": ["chores"]})["id"]
    for start, end in (("09:00", "09:25"), ("09:30", "09:55"), ("10:00", "10:15")):
        entry(engine, t, start, end)
    clock.set(2026, 12, 7, 12, 0)
    (w,) = worked(client)
    assert w["start"].startswith("2026-12-07T09:00") and w["end"].startswith("2026-12-07T10:15") and w["seconds"] == 65 * 60


def test_a_meeting_long_gap_starts_a_new_record(engine, clock, client):
    t = engine.work.create_item({"title": "UAT", "streams": ["chores"]})["id"]
    entry(engine, t, "09:00", "09:25")
    entry(engine, t, "11:00", "11:20")
    clock.set(2026, 12, 7, 12, 0)
    assert [w["seconds"] for w in worked(client)] == [25 * 60, 20 * 60]


def test_another_task_between_keeps_them_apart(engine, clock, client):
    a = engine.work.create_item({"title": "A", "streams": ["chores"]})["id"]
    b = engine.work.create_item({"title": "B", "streams": ["chores"]})["id"]
    entry(engine, a, "09:00", "09:25")
    entry(engine, b, "09:30", "09:55")
    entry(engine, a, "10:00", "10:25")
    clock.set(2026, 12, 7, 12, 0)
    assert [w["item_id"] for w in worked(client)] == [a, b, a]


def test_a_running_round_joins_and_counts_to_now(engine, clock, client):
    t = engine.work.create_item({"title": "UAT", "streams": ["chores"]})["id"]
    entry(engine, t, "09:00", "09:25")
    entry(engine, t, "09:30", None)
    clock.set(2026, 12, 7, 9, 40)
    (w,) = worked(client)
    assert w["end"] is None and w["seconds"] == 35 * 60


def test_rounds_join_by_real_time_across_the_daylight_saving_change(engine, clock, client):
    t = engine.work.create_item({"title": "Night shift", "streams": ["chores"]})["id"]
    # 2:30-2:55 am in summer time (+11:00), then 2:00-2:20 am after the clocks go back (+10:00): 5 minutes apart in real time
    for start, end in (("2027-04-04T02:30:00+11:00", "2027-04-04T02:55:00+11:00"), ("2027-04-04T02:00:00+10:00", "2027-04-04T02:20:00+10:00")):
        engine.db.run("INSERT INTO time_entries (item_id, kind, started_at, ended_at) VALUES (?, 'pomodoro', ?, ?)", (t, start, end))
    clock.set(2027, 4, 4, 9, 0)
    (w,) = worked(client)
    assert w["start"] == "2027-04-04T02:30:00+11:00" and w["seconds"] == 45 * 60
