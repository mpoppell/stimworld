"""Reminders on the calendar: each reminded task once, at its first reminder, with when it was done."""
from app.engine.basics import ACTION_PREFIX

from .conftest import run


def remind(engine, item_id, at_iso):
    engine.work.update_item(item_id, {"remind_at": at_iso})


def reminders(client):
    return client.get("/api/state").json()["reminders"]


def test_first_reminder_only(engine, clock, client):
    t = engine.work.create_item({"title": "Unload the laundry", "streams": ["chores"]})["id"]
    clock.set(2026, 12, 7, 14, 0)
    remind(engine, t, "2026-12-07T14:10:00+11:00")
    clock.set(2026, 12, 7, 14, 14)
    run(engine.tick())
    run(engine.notification_action(f"{ACTION_PREFIX}SNOOZE_{t}"))  # In an hour: reminded again at 15:14
    clock.set(2026, 12, 7, 15, 15)
    run(engine.tick())
    (r,) = reminders(client)
    assert r["item_id"] == t and r["at"].startswith("2026-12-07T14:14") and r["done"] is None and r["later"] is False


def test_done_time_is_kept(engine, clock, client):
    t = engine.work.create_item({"title": "Unload the dishwasher", "streams": ["chores"]})["id"]
    clock.set(2026, 12, 7, 18, 40)
    remind(engine, t, "2026-12-07T18:40:00+11:00")
    run(engine.tick())
    clock.set(2026, 12, 7, 19, 2)
    run(engine.item_action(t, "complete"))
    (r,) = reminders(client)
    assert r["at"].startswith("2026-12-07T18:40") and r["done"].startswith("2026-12-07T19:02")


def test_a_reminder_set_for_later_today(engine, clock, client):
    t = engine.work.create_item({"title": "Bins out", "streams": ["chores"]})["id"]
    clock.set(2026, 12, 7, 10, 0)
    remind(engine, t, "2026-12-07T19:00:00+11:00")
    (r,) = reminders(client)
    assert r["later"] is True and r["at"].startswith("2026-12-07T19:00") and r["done"] is None


def test_a_cleared_reminder_shows_nothing(engine, clock, client):
    t = engine.work.create_item({"title": "Bins out", "streams": ["chores"]})["id"]
    clock.set(2026, 12, 7, 10, 0)
    remind(engine, t, "2026-12-07T19:00:00+11:00")
    remind(engine, t, None)
    assert reminders(client) == []


def test_a_deleted_task_shows_nothing(engine, clock, client):
    t = engine.work.create_item({"title": "Gone", "streams": ["chores"]})["id"]
    clock.set(2026, 12, 7, 10, 0)
    remind(engine, t, "2026-12-07T10:00:00+11:00")
    run(engine.tick())
    assert client.post(f"/api/items/{t}/delete").status_code == 200
    assert reminders(client) == []


def test_a_reused_task_reminded_again_after_weeks_still_shows(engine, clock, client):
    t = engine.work.create_item({"title": "Unload the dishwasher", "streams": ["chores"]})["id"]
    engine.db.run("INSERT INTO activity (at, kind, item_id) VALUES ('2026-10-20T18:00:00+11:00', 'reminded', ?)", (t,))
    clock.set(2026, 12, 7, 18, 40)
    remind(engine, t, "2026-12-07T18:40:00+11:00")
    run(engine.tick())
    (r,) = reminders(client)
    assert r["at"].startswith("2026-12-07T18:40")  # the first reminder in the weeks the calendar shows


def test_records_carry_their_task_title_and_contexts(engine, clock, client):
    t = engine.work.create_item({"title": "Unload the laundry", "streams": ["chores"]})["id"]
    clock.set(2026, 12, 7, 14, 0)
    remind(engine, t, "2026-12-07T14:00:00+11:00")
    run(engine.tick())
    assert client.post("/api/timer/start", json={"mode": "pomodoro", "item_id": t}).status_code == 200
    clock.set(2026, 12, 7, 14, 20)
    client.post("/api/timer/stop")
    s = client.get("/api/state").json()
    assert (s["reminders"][0]["title"], s["reminders"][0]["contexts"]) == ("Unload the laundry", ["home"])
    assert (s["worked"][0]["title"], s["worked"][0]["contexts"]) == ("Unload the laundry", ["home"])


def test_finished_weeks_ago_still_shows(engine, clock, client):
    t = engine.work.create_item({"title": "Old laundry", "streams": ["chores"]})["id"]
    clock.set(2026, 12, 1, 14, 0)
    remind(engine, t, "2026-12-01T14:00:00+11:00")
    run(engine.tick())
    run(engine.item_action(t, "complete"))
    clock.set(2026, 12, 20, 9, 0)
    s = client.get("/api/state").json()
    assert t not in {i["id"] for i in s["items"]}  # too old for the lists
    assert [r["item_id"] for r in s["reminders"]] == [t]  # still on its day in the calendar


def test_reading_reminders_uses_an_index(engine):
    plan = engine.db.all("EXPLAIN QUERY PLAN SELECT item_id, MIN(at) FROM activity WHERE kind = 'reminded' AND at >= '2026' GROUP BY item_id")
    details = [r["detail"] for r in plan]
    assert any("activity_reminded" in d for d in details) and not any("TEMP B-TREE" in d for d in details), details


def test_first_reminder_by_real_time_across_the_daylight_saving_change(engine, clock, client):
    t = engine.work.create_item({"title": "Across the change", "streams": ["chores"]})["id"]
    # 2:30 am in summer time (+11:00) is 15:30 UTC; 2:10 am after the clocks go back (+10:00) is 16:10 UTC, later,
    # though its text sorts first
    for at in ("2027-04-04T02:10:00+10:00", "2027-04-04T02:30:00+11:00"):
        engine.db.run("INSERT INTO activity (at, kind, item_id) VALUES (?, 'reminded', ?)", (at, t))
    clock.set(2027, 4, 4, 9, 0)
    (r,) = reminders(client)
    assert r["at"] == "2027-04-04T02:30:00+11:00"
