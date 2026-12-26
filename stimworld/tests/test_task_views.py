"""Saved views for tasks: kept in Stimworld for every device, for Everything accounts only."""

from .test_access_levels import house  # noqa: F401  (a fixture)

SETUP = {"as": "table", "search": "tile", "table": {"order": [], "hidden": [], "sort": {"key": "due", "dir": 1}, "group": "col:planned", "filters": {}}}


def test_save_use_update_rename_and_delete(client):
    made = client.post("/api/task-views", json={"name": "Due soon", "setup": SETUP})
    assert made.status_code == 200, made.text
    view = made.json()["view"]
    assert client.get("/api/state").json()["task_views"] == [view]
    changed = {**SETUP, "search": ""}
    assert client.patch(f"/api/task-views/{view['id']}", json={"setup": changed}).json()["view"]["setup"] == changed
    assert client.patch(f"/api/task-views/{view['id']}", json={"name": "  Due   this week "}).json()["view"]["name"] == "Due this week"
    assert client.delete(f"/api/task-views/{view['id']}").status_code == 200
    assert client.get("/api/state").json()["task_views"] == []


def test_a_view_needs_a_name_and_a_small_setup(client):
    assert client.post("/api/task-views", json={"name": " ", "setup": SETUP}).status_code == 422
    assert client.post("/api/task-views", json={"name": "Huge", "setup": {"x": "y" * 30000}}).status_code == 422
    assert client.patch("/api/task-views/nope", json={"name": "Gone"}).status_code == 404


def test_task_views_and_the_blueprints_are_kept_apart(client):
    client.post("/api/task-views", json={"name": "Tasks view", "setup": SETUP})
    client.post("/api/register/views", json={"name": "Blueprint view", "setup": {"mode": "tree"}})
    state = client.get("/api/state").json()
    assert [v["name"] for v in state["task_views"]] == ["Tasks view"]
    assert [v["name"] for v in state["register"]["views"]] == ["Blueprint view"]


def test_only_everything_accounts_have_them(house):
    house["pops"].post("/api/task-views", json={"name": "Pops's view", "setup": SETUP})
    em = house["em"]
    assert em.get("/api/state").json().get("task_views") in (None, [])
    assert em.post("/api/task-views", json={"name": "Mine", "setup": SETUP}).status_code == 403
