"""Landfall valley, the game view: supplies earned from real work, the tasks it draws, and the page itself."""
from app import game

from .conftest import run


def test_supplies_follow_importance_and_cap_each_day(engine, clock):
    for importance in ("low", "normal", "high", "critical"):
        item = engine.work.create_item({"title": f"{importance} job", "streams": ["projects"], "importance": importance})
        run(engine.item_action(item["id"], "complete"))
    view = run(game.game_view(engine))
    assert view["today_points"]["tasks"] == 1 + 3 + 5 + 8
    assert view["points"] == 17 and view["day"] == 1 and view["finished"] == 4

    for n in range(10):  # a big day still earns no more than the cap
        item = engine.work.create_item({"title": f"critical {n}", "streams": ["projects"], "importance": "critical"})
        run(engine.item_action(item["id"], "complete"))
    view = run(game.game_view(engine))
    assert view["today_points"]["tasks"] == game.TASK_CAP
    assert view["today_points"]["total"] <= game.DAY_CAP

    clock.advance(days=1)  # a new day starts a new count, and the valley remembers both days
    item = engine.work.create_item({"title": "Next day", "streams": ["projects"]})
    run(engine.item_action(item["id"], "complete"))
    view = run(game.game_view(engine))
    assert view["day"] == 2 and view["today_points"]["tasks"] == 3
    assert view["points"] == game.TASK_CAP + 3


def test_tasks_become_valley_tasks(engine):
    item = engine.work.create_item({"title": "Write spec", "streams": ["projects"], "importance": "high"})
    engine.work.set_markers(item["id"], {"focus": True})
    done = engine.work.create_item({"title": "Send invoice", "streams": ["projects"]})
    run(engine.item_action(done["id"], "complete"))
    view = run(game.game_view(engine))
    by_title = {t["title"]: t for t in view["tasks"]}
    assert by_title["Write spec"]["focus"] is True and by_title["Write spec"]["importance"] == "high"
    assert by_title["Write spec"]["stage"] != "built"
    assert by_title["Send invoice"]["stage"] == "built"
    assert all(t["id"] for t in view["tasks"])


def test_readings_from_home_assistant(engine, ha):
    view = run(game.game_view(engine))
    assert view["power"] == {"battery": None, "solar": None, "grid": None} and view["dee"] is None
    ha.states[game.BATTERY] = {"entity_id": game.BATTERY, "state": "54.8", "attributes": {}}
    ha.states[game.SOLAR] = {"entity_id": game.SOLAR, "state": "unavailable", "attributes": {}}
    ha.states[game.WEATHER] = {"entity_id": game.WEATHER, "state": "partlycloudy", "attributes": {}}
    ha.states[game.DEE] = {"entity_id": game.DEE, "state": "cleaning", "attributes": {}}
    view = run(game.game_view(engine))
    assert view["power"]["battery"] == 55 and view["power"]["solar"] is None
    assert view["weather"] == "Partly cloudy" and view["dee"] == "cleaning"


def test_valley_documents_are_kept(client):
    assert client.get("/api/game/doc/layout/valley").json() == {"exists": False, "data": None}
    layout = {"city": {"roads": [], "props": []}, "savedAt": 1}
    assert client.put("/api/game/doc/layout/valley", json=layout).status_code == 200
    assert client.get("/api/game/doc/layout/valley").json() == {"exists": True, "data": layout}
    assert client.put("/api/game/doc/layout/valley", json=[1, 2]).status_code == 422
    assert client.get("/api/game/doc/bad..path!").status_code == 422


def test_page_is_served_with_live_data(client):
    page = client.get("/landfall")
    assert page.status_code == 200
    assert "window.STIMWORLD = " in page.text and '"live": true' in page.text
    assert "cdnjs.cloudflare.com" not in page.text and "static/dist/assets/landfall" in page.text
    # first visit starts from the layout made in the artifact
    assert client.get("/api/game/doc/layout/valley").json()["exists"] is True
    assert client.get("/api/game").json()["live"] is True


def test_restart_starts_the_valley_from_now(engine, clock, client):
    for n in range(3):
        item = engine.work.create_item({"title": f"Old {n}", "streams": ["projects"], "importance": "critical"})
        run(engine.item_action(item["id"], "complete"))
    clock.advance(minutes=5)
    view = client.post("/api/game/restart").json()
    assert (view["points"], view["finished"], view["day"], view["streamDone"]) == (0, 0, 0, {})
    clock.advance(minutes=5)
    item = engine.work.create_item({"title": "New", "streams": ["projects"]})
    run(engine.item_action(item["id"], "complete"))
    view = run(game.game_view(engine))
    assert (view["points"], view["finished"], view["day"]) == (3, 1, 1)


def _well(ha, doses, inbox=()):
    ha.states[game.WELLBEING] = {"entity_id": game.WELLBEING, "state": str(len(inbox)), "attributes": {
        "person": "Pops", "inbox": list(inbox), "doses": doses, "panel_path": "/wellbeing",
        "supply": [{"tracker_id": 18, "name": "Brightleaf", "days_left": 5, "runs_out_text": "12 Dec",
                    "alerts": [{"kind": "script", "level": "danger", "text": "Script expired. See your doctor"}]}],
        "doctor": {"by_text": "11 Dec"}}}


def test_valley_lists_what_stimworld_lists_for_today(engine, clock, ha):
    on_today = engine.work.create_item({"title": "Planned today", "streams": ["projects"], "planned_day": clock().date().isoformat()})
    busy = engine.work.create_item({"title": "Under way in Asana, not today", "streams": ["projects"]})
    engine.work.set_markers(busy["id"], {"in_progress": True})
    _well(ha, [{"dose_id": 1, "tracker_id": 18, "name": "Brightleaf", "amount": "2 drops", "time": "08:00", "status": "scheduled"}])
    dose = engine.work.create_item({"title": "Take Brightleaf (8:00am)", "streams": ["projects"], "planned_day": clock().date().isoformat()})
    engine.db.run("UPDATE items SET source = 'ha_todo' WHERE id = ?", (dose["id"],))
    titles = [t["title"] for t in run(game.game_view(engine))["tasks"]]
    assert titles == ["Planned today"]
    assert run(game.game_view(engine))["tasks"][0]["source"] == "Stimworld"
    assert on_today["id"] == run(game.game_view(engine))["tasks"][0]["id"]


def test_tasks_past_the_plots_are_listed_without_a_building(engine, clock):
    for n in range(game.MAX_PER_SIDE + 2):
        engine.work.create_item({"title": f"Job {n}", "streams": ["projects"], "planned_day": clock().date().isoformat()})
    tasks = run(game.game_view(engine))["tasks"]
    assert len(tasks) == game.MAX_PER_SIDE + 2
    assert [t.get("plot", True) for t in tasks].count(False) == 2


def test_clinic_reads_the_wellbeing_tracker(engine, clock, ha):  # clock: 10:00
    _well(ha, [{"dose_id": 1, "tracker_id": 24, "name": "Calmroot", "amount": "3 drops", "time": "06:00", "status": "taken"},
               {"dose_id": 2, "tracker_id": 18, "name": "Brightleaf", "amount": "2 drops", "time": "08:00", "status": "scheduled"},
               {"dose_id": 3, "tracker_id": 19, "name": "Quickfern", "amount": "1 drop", "time": "16:00", "status": "scheduled"}],
          inbox=[{"id": 77, "kind": "dose", "tracker_id": 18, "title": "Time for Brightleaf"}])
    w = run(game.game_view(engine))["wellbeing"]
    by = {d["name"]: d for d in w["doses"]}
    assert by["Calmroot"]["taken"] and not by["Calmroot"]["due"]
    assert by["Brightleaf"]["due"] and by["Brightleaf"]["at"] == "8:00am" and by["Brightleaf"]["reminder"] == 77
    assert not by["Quickfern"]["due"] and by["Quickfern"]["at"] == "4:00pm"
    assert w["alerts"][0]["text"].startswith("Script expired") and w["low"][0]["name"] == "Brightleaf"


def test_logging_a_dose_from_the_valley(engine, client, ha):
    _well(ha, [{"dose_id": 2, "tracker_id": 18, "name": "Brightleaf", "amount": "2 drops", "time": "08:00", "status": "scheduled"}],
          inbox=[{"id": 77, "kind": "dose", "tracker_id": 18}])
    assert client.post("/api/game/dose", json={"tracker": 18}).status_code == 200
    assert ("wellbeing_tracker", "log_dose", {"medication": "Brightleaf", "person": "Pops"}) in ha.calls
    assert client.post("/api/game/dose", json={"reminder": 77, "answer": "snooze"}).status_code == 200
    assert ("wellbeing_tracker", "answer_reminder", {"reminder_id": 77, "answer": "snooze"}) in ha.calls
    assert client.post("/api/game/dose", json={"tracker": 999}).status_code == 422


def test_clinic_counts_days_with_every_dose_taken(engine, clock, ha):
    run(game.game_view(engine))
    client_restart = game.restart(engine.db, clock())
    assert client_restart
    doses = [{"dose_id": 1, "tracker_id": 24, "name": "Calmroot", "time": "06:00", "status": "taken"},
             {"dose_id": 2, "tracker_id": 18, "name": "Brightleaf", "time": "08:00", "status": "scheduled"}]
    _well(ha, doses)
    assert run(game.game_view(engine))["well_days"] == 0
    doses[1]["status"] = "taken"
    assert run(game.game_view(engine))["well_days"] == 1
    clock.advance(days=1)
    doses[1]["status"] = "scheduled"
    assert run(game.game_view(engine))["well_days"] == 1  # a missed day doesn't count, and takes nothing away


def test_water_from_the_reminder_or_the_sensor(engine, client, ha):
    _well(ha, [], inbox=[{"id": 618, "kind": "hydration", "message": "2 of 8 glasses so far today. Tap how much you've just had."}])
    w = run(game.game_view(engine))["wellbeing"]["water"]
    assert w == {"today": 2, "goal": 8, "unit": "glasses", "step": 1, "reminder": 618}
    ha.states[game.WELLBEING]["attributes"]["water"] = {"today": 3, "goal": 8, "unit": "glasses", "step": 1}
    assert client.get("/api/wellbeing/water").json()["water"]["today"] == 3  # the sensor's own count wins
    assert client.post("/api/wellbeing/water", json={"amount": 1}).status_code == 200
    assert ("wellbeing_tracker", "log", {"item": "Water", "value": 1, "person": "Pops"}) in ha.calls
    assert client.post("/api/wellbeing/water", json={"amount": 0}).status_code == 422


def test_tasks_say_what_they_earn_and_whats_coming_up(engine, clock):
    today = clock().date()
    engine.work.create_item({"title": "Big one", "streams": ["projects"], "importance": "critical", "planned_day": today.isoformat()})
    friday = today + __import__("datetime").timedelta(days=4)  # Monday 7 Dec -> Friday 11 Dec
    engine.work.create_item({"title": "Later", "streams": ["projects"], "planned_day": friday.isoformat()})
    view = run(game.game_view(engine))
    assert view["tasks"][0]["supplies"] == 8
    assert view["upcoming"] == [{"id": view["upcoming"][0]["id"], "title": "Later", "day": "Friday", "ctx": "work", "stream": "Projects"}]


def test_gazebo_counts_meetings_held(engine):
    from datetime import date
    today = date(2026, 12, 14)
    assert game.meetings_held(engine.db, today, []) == 0
    two = [{"past": True}, {"past": True}, {"past": False}]
    assert game.meetings_held(engine.db, today, two) == 2
    assert game.meetings_held(engine.db, today, [{"past": True}]) == 2  # a meeting gone from the calendar later doesn't take one away
    assert game.meetings_held(engine.db, date(2026, 12, 15), [{"past": True}]) == 3
    assert "meetings_held" in run(game.game_view(engine))
