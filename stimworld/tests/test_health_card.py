"""The Health card on a Home Assistant dashboard: Home Assistant says who's looking, and only Everything accounts get anything."""

from fastapi.testclient import TestClient

from app.health.card import card

from .conftest import POPS, run
from .test_health_view import NOW, TZ, wellbeing

INGRESS = ("172.30.32.2", 50000)


def test_the_card_shows_the_next_dose_what_is_running_out_and_last_night(tmp_path):
    from app.health.view import health_view
    wellbeing(tmp_path)
    c = card(health_view(tmp_path / "health.db", TZ, NOW))
    assert c["allowed"] is True
    assert c["next_dose"] == {"name": "Morning tablet", "time": "8pm", "amount": "50 mg"}
    assert c["running_out"] == [{"name": "Morning tablet", "days_left": 4, "runs_out": "2026-12-29"}]
    assert c["last_night"] == {"night": "2026-12-25", "asleep_min": 390, "goal_min": 480}
    assert c["doses"] == {"taken": 0, "total": 1}


def test_no_health_means_an_empty_card():
    assert card(None) == {"allowed": True, "next_dose": None, "running_out": [], "last_night": None, "doses": {"taken": 0, "total": 0}}


def integration(app):
    token = (app.state.engine.db.path.parent / "integration_token").read_text().strip()
    return TestClient(app, client=INGRESS, headers={"Authorization": f"Bearer {token}"})


def test_only_an_everything_account_gets_the_card(app, tmp_path):
    TestClient(app, client=INGRESS, headers=POPS).get("/api/state")  # Pops opens Stimworld first: Everything
    TestClient(app, client=INGRESS, headers={"X-Remote-User-Id": "u-em", "X-Remote-User-Display-Name": "Em"}).get("/api/state")
    wellbeing(tmp_path)
    ha = integration(app)
    mine = ha.get("/api/integration/health/card", params={"user_id": "u-pops"}).json()
    assert mine["allowed"] is True and "open" in mine
    for who in ("u-em", "u-stranger", ""):
        assert ha.get("/api/integration/health/card", params={"user_id": who}).json() == {"allowed": False}


def test_the_card_needs_the_integrations_key(app):
    r = TestClient(app, client=INGRESS, headers=POPS).get("/api/integration/health/card", params={"user_id": "u-pops"})
    assert r.status_code == 401


def owned_app(app, tmp_path, clock):
    from .test_health_runner import EVENING, own
    TestClient(app, client=INGRESS, headers=POPS).get("/api/state")
    TestClient(app, client=INGRESS, headers={"X-Remote-User-Id": "u-em", "X-Remote-User-Display-Name": "Em"}).get("/api/state")
    own(tmp_path, app.state.engine)
    clock.now = EVENING
    run(app.state.engine.health_tick())
    return integration(app)


def test_logging_from_home_assistant_takes_the_next_dose(app, tmp_path, clock):
    ha = owned_app(app, tmp_path, clock)
    out = ha.post("/api/integration/health/log", json={"user_id": "u-pops"}).json()
    assert out == {"allowed": True, "logged": "Morning tablet", "named": False}
    assert [d["status"] for d in app.state.engine.health()["doses"]] == ["taken"]


def test_logging_a_named_medicine(app, tmp_path, clock):
    ha = owned_app(app, tmp_path, clock)
    out = ha.post("/api/integration/health/log", json={"user_id": "u-pops", "medicine": "morning TABLET"}).json()
    assert out == {"allowed": True, "logged": "Morning tablet", "named": True}
    assert ha.post("/api/integration/health/log", json={"user_id": "u-pops", "medicine": "aspirin"}).status_code == 404


def test_the_next_dose_for_home_assistant(app, tmp_path, clock):
    ha = owned_app(app, tmp_path, clock)
    assert ha.get("/api/integration/health/next", params={"user_id": "u-pops"}).json() == {
        "allowed": True, "next": {"name": "Morning tablet", "time": "8pm", "due": True}}


def test_a_dose_still_to_come_isnt_due(app, tmp_path, clock):
    from .test_health_runner import own
    from .test_health_view import NOW
    TestClient(app, client=INGRESS, headers=POPS).get("/api/state")
    own(tmp_path, app.state.engine)
    clock.now = NOW  # noon: the 8pm dose is still to come
    run(app.state.engine.health_tick())
    assert integration(app).get("/api/integration/health/next", params={"user_id": "u-pops"}).json() == {
        "allowed": True, "next": {"name": "Morning tablet", "time": "8pm", "due": False}}


def test_only_everything_logs_or_asks_from_home_assistant(app, tmp_path, clock):
    ha = owned_app(app, tmp_path, clock)
    for who in ("u-em", "u-stranger", ""):
        assert ha.post("/api/integration/health/log", json={"user_id": who}).json() == {"allowed": False}
        assert ha.get("/api/integration/health/next", params={"user_id": who}).json() == {"allowed": False}
    assert app.state.engine.health()["doses"][0]["status"] != "taken"


def test_logging_from_home_assistant_waits_for_the_takeover(app, tmp_path):
    TestClient(app, client=INGRESS, headers=POPS).get("/api/state")
    wellbeing(tmp_path)
    r = integration(app).post("/api/integration/health/log", json={"user_id": "u-pops"})
    assert r.status_code == 409
