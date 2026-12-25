"""Who has the health log: Wellbeing until Pops takes over, then Stimworld, with a way back for 14 days."""

from datetime import datetime, timedelta, timezone

import pytest

from app.health.copy import HealthCopy
from app.health.owner import Owner
from app.work import ValidationError

from .conftest import run
from .test_health_copy import wellbeing  # noqa: F401  (a fixture)
from .test_health_view import wellbeing as wellbeing_log

NOW = datetime(2026, 12, 25, 1, 0, tzinfo=timezone.utc)


def day(differences=(), compared=3):
    return {"compared": compared, "differences": list(differences), "skipped": []}


def test_ready_after_two_matched_days(tmp_path):
    o = Owner(tmp_path, lambda: NOW)
    assert o.ready({"days": {"2026-12-25": day()}}) == {"ready": False, "matched_days": 1}
    assert o.ready({"days": {"2026-12-24": day(), "2026-12-25": day()}}) == {"ready": True, "matched_days": 2}
    assert o.ready(None) == {"ready": False, "matched_days": 0}


def test_a_day_with_differences_starts_the_count_again(tmp_path):
    o = Owner(tmp_path, lambda: NOW)
    days = {"2026-12-23": day(), "2026-12-24": day(["Vyvanse on 2026-12-24: …"]), "2026-12-25": day()}
    assert o.ready({"days": days})["matched_days"] == 1
    # a day with nothing to compare doesn't count as matched
    assert o.ready({"days": {"2026-12-24": day(), "2026-12-25": day(compared=0)}})["matched_days"] == 0


class FakeWellbeing:
    def __init__(self, confirm=True):
        self.confirm, self.calls = confirm, []

    async def post(self, url, token, path, body):
        self.calls.append((path, body))
        if not self.confirm:
            raise ValidationError("Wellbeing didn't answer")
        return {"handed_over": path.endswith("handover"), "at": "2026-12-25T01:00:00+00:00"}


def setup(tmp_path, wellbeing, confirm=True):
    data = tmp_path / "data"
    data.mkdir()
    wellbeing_log(data)  # a real health.db, as copied
    fake = FakeWellbeing(confirm)

    async def fetch(url, token, user_id):  # the final copy: keep the log as it is
        from app.health.wellbeing.db import Database
        from app.health.wellbeing.export import export_person
        return export_person(Database(data / "health.db"), user_id)
    copy = HealthCopy(data, wellbeing["ha"], lambda: NOW, fetch=fetch, post=fake.post)
    return Owner(data, lambda: NOW), copy, fake


def test_takeover_copies_then_hands_over_then_owns(tmp_path, wellbeing):
    o, copy, fake = setup(tmp_path, wellbeing)
    assert o.state() == {"owner": "wellbeing", "since": None}
    run(o.take_over(copy, "u-pops"))
    assert fake.calls == [("/api/integration/handover", {"user_id": "u-pops"})]
    assert o.state() == {"owner": "stimworld", "since": NOW.isoformat(timespec="seconds")}
    assert copy.status()["at"] == NOW.isoformat(timespec="seconds")  # copied one last time


def test_takeover_changes_nothing_when_wellbeing_does_not_confirm(tmp_path, wellbeing):
    o, copy, _ = setup(tmp_path, wellbeing, confirm=False)
    with pytest.raises(ValidationError, match="Wellbeing didn't answer"):
        run(o.take_over(copy, "u-pops"))
    assert o.state()["owner"] == "wellbeing"


def test_copying_stops_once_stimworld_owns_it(tmp_path, wellbeing):
    o, copy, _ = setup(tmp_path, wellbeing)
    run(o.take_over(copy, "u-pops"))
    assert run(copy.refresh()) is False


def test_hand_back_sends_everything_and_copies_again(tmp_path, wellbeing):
    o, copy, fake = setup(tmp_path, wellbeing)
    run(o.take_over(copy, "u-pops"))
    assert o.can_hand_back()
    run(o.hand_back(copy, "u-pops"))
    path, body = fake.calls[-1]
    assert path == "/api/integration/takeback" and body["user_id"] == "u-pops"
    assert [t["name"] for t in body["data"]["tables"]["trackers"] if t["kind"] == "medication"] == ["Morning tablet"]
    assert o.state()["owner"] == "wellbeing" and run(copy.refresh()) is True


def test_hand_back_ends_after_14_days(tmp_path, wellbeing):
    o, copy, _ = setup(tmp_path, wellbeing)
    run(o.take_over(copy, "u-pops"))
    later = Owner(tmp_path / "data", lambda: NOW + timedelta(days=14, minutes=1))
    assert not later.can_hand_back()
    with pytest.raises(ValidationError):
        run(later.hand_back(copy, "u-pops"))


def test_early_takeover_needs_confirming(client):
    r = client.post("/api/health/takeover", json={})
    assert r.status_code == 422 and "Confirm to take over anyway" in r.json()["detail"]
    assert client.get("/api/health/owner").json() == {"state": {"owner": "wellbeing", "since": None}, "ready": False,
                                                      "matched_days": 0, "can_hand_back": False}


def owned_client(tmp_path, client, engine):
    from .test_health_runner import own
    own(tmp_path, engine)
    return client


def test_switching_off_runs_the_integrations_action_and_notes_it(tmp_path, client, engine, ha):
    owned_client(tmp_path, client, engine)
    ha.answers["stimworld.switch_off_wellbeing"] = {"done": ["Backing up Wellbeing"], "dashboards": ["default"], "left_alone": []}
    out = client.post("/api/health/switch-off").json()
    assert out["result"]["dashboards"] == ["default"]
    assert out["state"]["wellbeing_off"] and out["can_hand_back"] is False
    assert client.post("/api/health/handback").status_code == 422


def test_switching_off_says_why_it_stopped(tmp_path, client, engine, ha):
    owned_client(tmp_path, client, engine)
    ha.answers["stimworld.switch_off_wellbeing"] = RuntimeError("Backing up Wellbeing stopped the switch-off: Supervisor is busy")
    r = client.post("/api/health/switch-off")
    assert r.status_code == 422 and "Supervisor is busy" in r.json()["detail"]
    assert not client.get("/api/health/owner").json()["state"].get("wellbeing_off")


def test_switching_off_needs_stimworld_to_have_the_log(tmp_path, client):
    from .test_health_view import wellbeing as log
    log(tmp_path)
    assert client.post("/api/health/switch-off").status_code == 422
