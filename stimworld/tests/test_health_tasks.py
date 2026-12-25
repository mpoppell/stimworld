"""Refill and new-script reminders become Health tasks in Stimworld, never in Home Assistant."""

from datetime import timedelta

from .conftest import run
from .test_access_levels import house  # noqa: F401  (a fixture)
from .test_health_runner import EVENING, own


def health_tasks(engine):
    return [i for i in engine.state()["items"] if i.get("health")]


def everything(engine):
    return engine.db.all("SELECT id, title, status, planned_day, health, source FROM items WHERE health = 1")


def test_running_low_makes_a_health_task(tmp_path, engine, clock):
    own(tmp_path, engine)
    clock.now = EVENING
    run(engine.health_tick())
    rows = everything(engine)
    assert [(r["title"], r["status"], r["source"]) for r in rows] == [("Refill Morning tablet", "open", "health")]
    run(engine.health_tick())
    assert len(everything(engine)) == 1  # not made twice


def test_the_task_closes_when_refilled(tmp_path, engine, clock, client):
    own(tmp_path, engine)
    clock.now = EVENING
    run(engine.health_tick())
    med = client.get("/api/state").json()["health"]["medicines"][0]
    client.post(f"/api/health/medicines/{med['id']}/refill", json={"quantity": 60})
    run(engine.health_tick())
    assert [r["status"] for r in everything(engine)] == ["done"]


def test_a_task_ticked_off_by_hand_isnt_made_again_while_the_need_lasts(tmp_path, engine, clock):
    own(tmp_path, engine)
    clock.now = EVENING
    run(engine.health_tick())
    engine.work.complete(everything(engine)[0]["id"])
    clock.now = EVENING + timedelta(hours=1)
    run(engine.health_tick())
    assert [r["status"] for r in everything(engine)] == ["done"]


def test_health_tasks_never_reach_home_assistant(tmp_path, engine, clock):
    own(tmp_path, engine)
    clock.now = EVENING
    run(engine.health_tick())
    titles = str(engine.overview()) + str([c for c in engine.ha.calls if c[0] == "todo"])
    assert "Morning tablet" not in titles


def test_assigned_accounts_never_see_them(tmp_path, engine, clock, house):
    own(tmp_path, engine)
    clock.now = EVENING
    run(engine.health_tick())
    assert "Refill Morning tablet" not in str(house["em"].get("/api/state").json())
    assert "Refill Morning tablet" in str(house["pops"].get("/api/state").json())


def test_nothing_is_made_while_wellbeing_has_the_log(tmp_path, engine, clock):
    from .test_health_view import wellbeing
    wellbeing(tmp_path)
    clock.now = EVENING
    run(engine.health_tick())
    assert everything(engine) == []


def test_handing_back_ticks_off_open_health_tasks(tmp_path, engine, clock):
    own(tmp_path, engine)
    clock.now = EVENING
    run(engine.health_tick())
    (tmp_path / "health-owner.json").write_text('{"owner": "wellbeing", "since": null}')
    run(engine.health_owner_changed())
    assert [r["status"] for r in everything(engine)] == ["done"]  # Wellbeing's to-do list has them again
