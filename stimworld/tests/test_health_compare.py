"""Side by side: Stimworld plans the same doses as Wellbeing from each fresh copy, without sending anything."""

import sqlite3

from app.health.compare import Compare, compare_plans

from .test_health_view import NOW, TZ, wellbeing


def test_the_same_schedules_give_the_same_doses(tmp_path):
    wellbeing(tmp_path)
    out = compare_plans(tmp_path / "health.db", TZ, NOW)
    assert out == {"compared": 3, "differences": [], "skipped": []}


def test_a_dose_wellbeing_planned_differently_is_named(tmp_path):
    _, med = wellbeing(tmp_path)
    conn = sqlite3.connect(tmp_path / "health.db")
    with conn:
        conn.execute("UPDATE doses SET local_time = '20:30' WHERE local_day = '2026-12-25'")
    out = compare_plans(tmp_path / "health.db", TZ, NOW)
    assert sorted(out["differences"]) == [
        "Morning tablet on 2026-12-25: Stimworld plans 8pm, Wellbeing doesn't",
        "Morning tablet on 2026-12-25: Wellbeing plans 8:30pm, Stimworld doesn't"]


def test_comparing_leaves_the_copy_alone(tmp_path):
    wellbeing(tmp_path)
    before = sqlite3.connect(tmp_path / "health.db").execute("SELECT * FROM doses ORDER BY id").fetchall()
    conn = sqlite3.connect(tmp_path / "health.db")
    with conn:
        conn.execute("DELETE FROM doses")
    compare_plans(tmp_path / "health.db", TZ, NOW)
    assert sqlite3.connect(tmp_path / "health.db").execute("SELECT COUNT(*) FROM doses").fetchone()[0] == 0
    assert before  # there were doses to delete


def test_doses_that_need_home_assistant_are_skipped_and_said(tmp_path):
    db, med = wellbeing(tmp_path)
    conn = sqlite3.connect(tmp_path / "health.db")
    with conn:
        conn.execute("UPDATE schedules SET settings = json_set(settings, '$.only_when', json('{\"entity_id\": \"sensor.pollen\", \"at_least\": 3}'))")
    out = compare_plans(tmp_path / "health.db", TZ, NOW)
    assert out["skipped"] == ["Morning tablet (only on some days, which needs Home Assistant)"] and out["compared"] == 0


def test_each_day_is_kept_for_the_week(tmp_path, clock):
    wellbeing(tmp_path)
    c = Compare(tmp_path, TZ, lambda: NOW)
    c.run()
    c.run()  # a later copy the same day replaces that day's result
    days = c.status()["days"]
    assert list(days) == ["2026-12-25"] and days["2026-12-25"]["differences"] == [] and days["2026-12-25"]["runs"] == 2


def test_settings_shows_the_week_side_by_side(client, engine, tmp_path):
    wellbeing(tmp_path)
    assert client.get("/api/health/copy").json()["compare"] is None
    engine.health_compare.run()
    days = client.get("/api/health/copy").json()["compare"]["days"]
    assert len(days) == 1 and next(iter(days.values()))["differences"] == []
