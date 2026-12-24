"""The Health card on a Home Assistant dashboard: Home Assistant says who's looking, and only Everything accounts get anything."""

from fastapi.testclient import TestClient

from app.health.card import card

from .conftest import POPS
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
