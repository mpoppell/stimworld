"""Guided setup: pasting an Asana token in the app, suggestions from your own fields, the checklist."""

import httpx
import pytest
from fastapi.testclient import TestClient

from app.asana import AsanaClient
from app.main import create_app

from .conftest import POPS, make_settings, run
from .test_asana import FakeAsana


@pytest.fixture
def setup_app(tmp_path, clock, ha):
    fake = FakeAsana()
    app = create_app(make_settings(tmp_path), clock=clock, ha=ha)
    app.state.engine.make_asana = lambda token: AsanaClient(token, transport=httpx.MockTransport(fake.handler))
    return app, fake


def test_paste_token_checks_it_first(setup_app):
    app, fake = setup_app
    c = TestClient(app, client=("172.30.32.2", 1), headers=POPS)
    r = c.post("/api/asana/token", json={"token": "nope"})
    assert r.status_code == 422 and "doesn't look like" in r.json()["detail"]
    r = c.post("/api/asana/token", json={"token": "x" * 30})
    assert r.status_code == 422 and "refused the token" in r.json()["detail"]
    assert app.state.engine.asana.client is None
    # Fake accepts only good-token: make the check pass with a long good token
    fake_token = "good-token"
    app.state.engine.make_asana = lambda token: AsanaClient(fake_token, transport=httpx.MockTransport(fake.handler))
    r = c.post("/api/asana/token", json={"token": "1/12345:abcdefghijklmnopqrstuv"}).json()
    assert r["asana_me"]["name"] == "Matthew Poppell"
    st = r["asana_status"]
    assert st["configured"] and st["token_source"] == "app" and st["cached"] == 409 and not st["enabled"]
    assert app.state.db.kv_get("asana_token") == "1/12345:abcdefghijklmnopqrstuv"


def test_suggestions_come_from_your_fields(setup_app):
    app, fake = setup_app
    eng = app.state.engine
    eng.make_asana = lambda token: AsanaClient("good-token", transport=httpx.MockTransport(fake.handler))
    c = TestClient(app, client=("172.30.32.2", 1), headers=POPS)
    c.post("/api/asana/token", json={"token": "1/12345:abcdefghijklmnopqrstuv"})
    sug = c.post("/api/asana/preview", json={}).json()["suggest"]
    prio, status = sug["rules"]
    assert prio["field"] == "Priority score" and prio["sort"] == "high" and prio["on"]
    assert 20 <= prio["at_least"] <= 40  # the top quarter of mostly-low backlog scores
    assert status["field"] == "Status" and set(status["bring"]) == {"In progress", "Blocked", "In review"}
    assert set(status["leave"]) == {"Backlog", "On hold"}
    assert status["markers"] == {"In progress": "in_progress", "Blocked": "waiting", "In review": "watching"}


def test_disconnect_hides_tasks(setup_app):
    app, fake = setup_app
    eng = app.state.engine
    eng.make_asana = lambda token: AsanaClient("good-token", transport=httpx.MockTransport(fake.handler))
    c = TestClient(app, client=("172.30.32.2", 1), headers=POPS)
    c.post("/api/asana/token", json={"token": "1/12345:abcdefghijklmnopqrstuv"})
    c.patch("/api/settings", json={"asana": {"rules": [{"field": "Status", "bring": ["In progress"]}], "enabled": True}})
    assert any(i["source"] == "asana" and i["status"] == "open" for i in c.get("/api/state").json()["items"])
    r = c.delete("/api/asana/token").json()
    assert not any(i["source"] == "asana" and i["status"] == "open" for i in r["items"])
    assert not r["asana_status"]["configured"] and app.state.db.kv_get("asana_token") is None


def test_setup_checklist(client, engine):
    s = client.get("/api/state").json()["setup"]
    assert s == {"dismissed": False, "phone": False, "gmail": False, "asana": False, "lists": False, "pomodoro": False}
    run(engine.todo.sync_all())
    client.patch("/api/settings", json={"notify_targets": ["notify.mobile_app_matthew_s_s26_ultra"]})
    client.post("/api/timer/start", json={"mode": "pomodoro"})
    s = client.get("/api/state").json()["setup"]
    assert s["phone"] and s["lists"] and s["pomodoro"]
    assert client.post("/api/setup/dismiss").json()["setup"]["dismissed"]
