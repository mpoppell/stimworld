"""Chores from Home Assistant: an appliance finishes, a task appears; the next cycle ticks it off."""

from fastapi.testclient import TestClient

from .conftest import run
from .test_api import integration_token


def outside(app, tmp_path):
    c = TestClient(app, client=("172.30.32.1", 1234))
    c.headers["Authorization"] = f"Bearer {integration_token(tmp_path)}"
    return c


def open_items(engine, title):
    return [i for i in engine.work.items_for_state({}, {}) if i["title"] == title and i["status"] == "open"]


def test_one_open_task_per_key_with_a_reminder(app, tmp_path, engine, clock):
    o = outside(app, tmp_path)
    r = o.post("/api/integration/add", json={"title": "Unload the dishwasher", "stream": "Chores", "key": "dishwasher",
                                             "remind_in": 60}).json()
    assert r["created"] and r["item"]["remind_at"].startswith("2026-12-07T11:00")
    assert [s["name"] for s in engine.work.streams() if s["id"] in r["item"]["streams"]] == ["Chores"]
    # finishing again the next day: the same task comes back to today, with a fresh reminder
    clock.advance(days=1, hours=2)
    r2 = o.post("/api/integration/add", json={"title": "Unload the dishwasher", "stream": "Chores", "key": "dishwasher",
                                              "remind_in": 60}).json()
    assert not r2["created"] and r2["item"]["id"] == r["item"]["id"]
    assert r2["item"]["planned_day"] == "2026-12-08" and r2["item"]["remind_at"].startswith("2026-12-08T13:00")
    assert len(open_items(engine, "Unload the dishwasher")) == 1
    # a different key is its own task
    o.post("/api/integration/add", json={"title": "Hang out the washing", "key": "washing_machine"})
    assert len(open_items(engine, "Hang out the washing")) == 1


def test_reminders_never_overnight(engine, clock):
    clock.set(2026, 12, 7, 21, 30)
    assert engine.remind_time(60).startswith("2026-12-08T07:30")
    clock.set(2026, 12, 8, 1, 0)
    assert engine.remind_time(60).startswith("2026-12-08T07:30")
    clock.set(2026, 12, 8, 6, 50)
    assert engine.remind_time(15).startswith("2026-12-08T07:05")
    clock.set(2026, 12, 8, 20, 0)
    assert engine.remind_time(60).startswith("2026-12-08T21:00")


def test_next_cycle_ticks_it_off_and_clears_the_phone(app, tmp_path, engine, clock, ha):
    engine.work.update_settings({"notify_targets": ["notify.mobile_app_matthew_s_s26_ultra"]})
    o = outside(app, tmp_path)
    item = o.post("/api/integration/add", json={"title": "Hang out the washing", "key": "washing_machine", "remind_in": 30}).json()["item"]
    clock.advance(minutes=31)
    run(engine.check_reminders())
    assert any(n["message"] == "Hang out the washing" for n in ha.notifications())
    r = o.post("/api/integration/complete", json={"key": "washing_machine"}).json()
    assert r["completed"] == 1 and not open_items(engine, "Hang out the washing")
    assert ha.notifications()[-1] == {"message": "clear_notification", "data": {"tag": f"stimworld_item_{item['id']}"}}
    # nothing open: nothing to do
    assert o.post("/api/integration/complete", json={"key": "washing_machine"}).json()["completed"] == 0
