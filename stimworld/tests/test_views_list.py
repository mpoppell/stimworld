"""One list of views for the tab row: four built-ins, the views you make, your order, and the old saved views moved in once."""

from app.main import create_app

from .conftest import make_settings
from .test_access_levels import house  # noqa: F401  (a fixture)

SETUP = {"search": "tile", "table": {"order": [], "hidden": [], "sort": {"key": "due", "dir": 1}, "group": "col:planned", "filters": {}}}


def views(client):
    return client.get("/api/state").json()["views"]


def test_the_five_built_ins_come_first(client):
    built = views(client)
    assert [(v["id"], v["name"], v["type"], v["source"], v["built_in"]) for v in built] == [
        ("calendar", "Calendar", "calendar", "tasks", True), ("board", "Board", "board", "tasks", True),
        ("table", "Table", "table", "tasks", True), ("blueprint", "Blueprint", "tree", "things", True),
        ("inbox", "Inbox", "inbox", "tasks", True)]


def test_make_rename_save_and_delete(client):
    first = client.post("/api/views", json={"type": "list"}).json()["view"]
    second = client.post("/api/views", json={"type": "list"}).json()["view"]
    assert (first["name"], first["source"], second["name"]) == ("List", "tasks", "List 2")
    client.patch(f"/api/views/{second['id']}", json={"name": "By plan", "setup": SETUP})
    made = next(v for v in views(client) if v["id"] == second["id"])
    assert (made["name"], made["setup"], made["built_in"]) == ("By plan", SETUP, False)
    assert client.delete(f"/api/views/{second['id']}").status_code == 200
    assert second["id"] not in [v["id"] for v in views(client)]


def test_a_things_view(client):
    made = client.post("/api/views", json={"type": "map", "name": "Garden"}).json()["view"]
    assert (made["name"], made["source"], made["setup"]) == ("Garden", "things", {"mode": "map"})


def test_a_built_in_is_reset_not_deleted(client):
    client.patch("/api/views/table", json={"name": "Everything", "setup": SETUP})
    assert next(v for v in views(client) if v["id"] == "table")["setup"] == SETUP
    client.delete("/api/views/table")
    table = next(v for v in views(client) if v["id"] == "table")
    assert (table["name"], table["setup"]) == ("Table", {})


def test_order(client):
    a = client.post("/api/views", json={"type": "list"}).json()["view"]["id"]
    assert client.put("/api/views/order", json={"ids": [a, "table", "calendar"]}).status_code == 200
    assert [v["id"] for v in views(client)] == [a, "table", "calendar", "board", "blueprint", "inbox"]


def test_a_bad_type_or_huge_setup_is_refused(client):
    assert client.post("/api/views", json={"type": "dashboard"}).status_code == 422
    assert client.post("/api/views", json={"type": "list", "setup": {"x": "y" * 30000}}).status_code == 422
    assert client.patch("/api/views/nope", json={"name": "Gone"}).status_code == 404


def test_moving_the_old_views_happens_once(tmp_path, clock, ha):
    from fastapi.testclient import TestClient
    from .conftest import POPS
    first = create_app(make_settings(tmp_path), clock=clock, ha=ha)
    db = first.state.engine.db
    db.kv_set("task_views", [{"id": "a1", "name": "Columns", "setup": {"as": "list", "search": "x"}},
                             {"id": "b2", "name": "Due soon", "setup": {"as": "table", "table": SETUP["table"]}}])
    db.kv_set("register_views", [{"id": "c3", "name": "Garden map", "setup": {"mode": "map", "wish": True}}])
    for _ in range(2):  # the next start moves nothing again
        app = create_app(make_settings(tmp_path), clock=clock, ha=ha)
        moved = [v for v in TestClient(app, client=("172.30.32.2", 50000), headers=POPS).get("/api/state").json()["views"] if not v["built_in"]]
        assert [(v["name"], v["type"], v["source"]) for v in moved] == [("Columns", "board", "tasks"), ("Due soon", "table", "tasks"), ("Garden map", "map", "things")]
    assert moved[1]["setup"]["table"] == SETUP["table"] and moved[2]["setup"]["mode"] == "map"


def test_an_assigned_account_sees_calendar_and_blueprint_only(house):
    house["pops"].post("/api/views", json={"type": "list", "name": "Pops's list"})
    house["pops"].patch("/api/views/calendar", json={"setup": {"sub": "week", "search": "secret"}})
    em = house["em"]
    seen = em.get("/api/state").json()["views"]
    assert [(v["id"], v["setup"]) for v in seen] == [("calendar", {"sub": "day"}), ("blueprint", {"mode": "tree"})]
    assert em.post("/api/views", json={"type": "list"}).status_code == 403
    assert em.patch("/api/views/calendar", json={"name": "Mine"}).status_code == 403
    assert em.delete("/api/views/calendar").status_code == 403
    assert em.put("/api/views/order", json={"ids": ["calendar"]}).status_code == 403
