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
    assert "cdnjs.cloudflare.com" not in page.text and "static/landfall/three.min.js" in page.text
    # first visit starts from the layout made in the artifact
    assert client.get("/api/game/doc/layout/valley").json()["exists"] is True
    assert client.get("/static/landfall/three.min.js").status_code == 200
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
