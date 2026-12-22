from fastapi.testclient import TestClient

from app import __version__
from app.companion import integration_token


def test_state_and_quick_add(client):
    state = client.get("/api/state").json()
    assert state["version"] == __version__
    assert state["context"]["context"] in ("home", "work", "both")
    body = client.post("/api/quick-add", json={"text": "Mow lawn #chores today", "context": "home"}).json()
    assert body["item"]["title"] == "Mow lawn" and body["item"]["today"]
    assert any(i["title"] == "Mow lawn" for i in body["items"])


def test_item_flow(client):
    item = client.post("/api/items", json={"title": "Fix bug", "streams": ["development"]}).json()["item"]
    r = client.patch(f"/api/items/{item['id']}", json={"importance": "urgent"})
    assert r.status_code == 422 and "Importance" in r.json()["detail"]
    client.post(f"/api/items/{item['id']}/markers", json={"waiting": True})
    done = client.post(f"/api/items/{item['id']}/complete").json()
    assert done["item"]["status"] == "done" and done["undo"]["label"] == "Completed Fix bug"
    undone = client.post("/api/undo").json()
    assert undone["message"] == "Undone: Completed Fix bug"
    assert next(i for i in undone["items"] if i["id"] == item["id"])["waiting"]
    assert client.post(f"/api/items/{item['id']}/explode").status_code == 422
    assert client.patch("/api/items/9999", json={"title": "x"}).status_code == 404


def test_timer_and_context(client):
    s = client.post("/api/timer/start", json={"mode": "pomodoro"}).json()
    assert s["timer"]["phase"] == "focus"
    assert client.post("/api/timer/resume").status_code == 422
    s = client.post("/api/context", json={"context": "work"}).json()
    assert s["context"]["context"] == "work" and s["context"]["manual"]


def test_settings_validation(client):
    assert client.patch("/api/settings", json={"work_start": "9am"}).status_code == 422
    s = client.patch("/api/settings", json={"work_start": "08:30", "pomodoro": {"focus": 30}}).json()
    assert s["settings"]["work_start"] == "08:30" and s["settings"]["pomodoro"]["focus"] == 30


def test_ha_options(client):
    o = client.get("/api/ha/options").json()
    assert o["notify"] == ["notify.mobile_app_matthew_s_s26_ultra"]
    assert {t["entity_id"] for t in o["todo"]} == {"todo.shopping_list", "todo.haos_list"}
    assert o["zones"] == ["Work"]


