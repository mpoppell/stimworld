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
