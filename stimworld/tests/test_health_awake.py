"""The Awake switch, once it comes from Stimworld's integration, tells the app when you're up or back asleep."""

import sqlite3
from datetime import timedelta

from .test_health_card import integration, owned_app
from .test_health_view import wellbeing


def wakes(tmp_path):
    with sqlite3.connect(tmp_path / "health.db") as c:
        return c.execute("SELECT day, source FROM wake_days ORDER BY day").fetchall()


def test_the_switch_learns_who_and_which_phones(app, tmp_path, clock):
    ha = owned_app(app, tmp_path, clock)
    app.state.engine.health_runner.engine.save_person("u-pops", {"devices": ["mobile_app_phone"]})
    people = ha.get("/api/integration/health/people").json()["people"]
    assert people == {"u-pops": {"user_id": "u-pops", "name": "Pops", "delivery": {"devices": ["mobile_app_phone"]}}}


def test_getting_up_is_recorded_once_a_day(app, tmp_path, clock):
    ha = owned_app(app, tmp_path, clock)
    at = (clock.now - timedelta(hours=12)).isoformat()  # 8:01am
    out = ha.post("/api/integration/health/wake", json={"user_id": "u-pops", "at": at, "source": "awake_switch"})
    assert out.status_code == 200 and out.json()["name"] == "Pops"
    ha.post("/api/integration/health/wake", json={"user_id": "u-pops", "source": "awake_switch"})
    assert wakes(tmp_path) == [("2026-12-25", "awake_switch")]


def test_back_to_sleep_undoes_todays_wake_up(app, tmp_path, clock):
    ha = owned_app(app, tmp_path, clock)
    ha.post("/api/integration/health/wake", json={"user_id": "u-pops", "source": "awake_switch"})
    ha.post("/api/integration/health/asleep", json={"user_id": "u-pops"})
    assert wakes(tmp_path) == []


def test_the_switch_becomes_the_wake_source(app, tmp_path, clock):
    ha = owned_app(app, tmp_path, clock)
    ha.post("/api/integration/health/wake_source", json={"user_id": "u-pops", "entity_id": "switch.wellbeing_pops_awake"})
    assert app.state.engine.health_runner.engine.wake_source("u-pops") == "switch.wellbeing_pops_awake"
    assert ha.post("/api/integration/health/wake_source", json={"user_id": "u-pops", "entity_id": "light.kitchen"}).status_code == 422


def test_waking_needs_stimworld_to_have_the_log(app, tmp_path):
    wellbeing(tmp_path)
    ha = integration(app)
    assert ha.post("/api/integration/health/wake", json={"user_id": "u-pops"}).status_code == 409
    assert ha.get("/api/integration/health/people").json() == {"people": {}}


def test_only_the_person_in_the_log(app, tmp_path, clock):
    ha = owned_app(app, tmp_path, clock)
    assert ha.post("/api/integration/health/wake", json={"user_id": "u-em"}).status_code == 404
