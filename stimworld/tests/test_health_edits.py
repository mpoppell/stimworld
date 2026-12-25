"""Changing the health log in Stimworld: only once Stimworld has it, and only for Everything accounts."""

import pytest

from .test_health_runner import EVENING, own
from .test_health_view import wellbeing

WAIT = "Health takes over from Wellbeing in Settings → Health"


@pytest.fixture
def owned(tmp_path, engine, clock, client):
    own(tmp_path, engine)
    clock.now = EVENING
    return client


def health(client):
    return client.get("/api/state").json()["health"]


def med(client):
    return health(client)["medicines"][0]


def test_edits_wait_until_stimworld_has_the_log(tmp_path, client):
    wellbeing(tmp_path)
    r = client.post(f"/api/health/medicines/{1}/log", json={})
    assert r.status_code == 409 and r.json()["detail"] == WAIT
    assert health(client)["owner"] == "wellbeing"


def test_taking_a_dose_marks_it_taken(owned):
    run_tick(owned)
    dose = next(d for d in health(owned)["doses"] if d["status"] == "due")
    owned.post(f"/api/health/doses/{dose['id']}", json={"verb": "taken"})
    assert next(d for d in health(owned)["doses"] if d["id"] == dose["id"])["status"] == "taken"


def test_logging_a_medicine_takes_one_from_the_supply(owned):
    left = med(owned)["left"]
    owned.post(f"/api/health/medicines/{med(owned)['id']}/log", json={})
    assert med(owned)["left"] == left - 1


def test_refilling_adds_to_the_supply(owned):
    left = med(owned)["left"]
    owned.post(f"/api/health/medicines/{med(owned)['id']}/refill", json={"count": 30})
    assert med(owned)["left"] == left + 30


def test_changing_a_medicine_its_schedule_and_supply(owned):
    m = med(owned)
    owned.put(f"/api/health/medicines/{m['id']}", json={"name": "Morning tablet XR", "dose": 75, "notes": "With food"})
    owned.put(f"/api/health/medicines/{m['id']}/schedule", json={"enabled": True, "settings": {"times": ["07:30"]}})
    owned.put(f"/api/health/medicines/{m['id']}/supply", json={"enabled": True, "count": 40, "per_day": 1})
    m = med(owned)
    assert (m["name"], m["strength"], m["details"]["notes"]) == ("Morning tablet XR", "75 mg", "With food")
    assert m["details"]["schedule"]["times"] == ["07:30"] and m["left"] == 40


def test_answering_the_check_in(owned):
    owned.post("/api/health/checkin", json={"key": "mood", "chosen": ["Great"]})
    owned.post("/api/health/checkin", json={"key": "emotions", "chosen": ["Calm", "Grateful"]})
    q = {x["key"]: x["chosen"] for x in health(owned)["checkin"]["questions"]}
    assert q["mood"] == ["Great"] and sorted(q["emotions"]) == ["Calm", "Grateful"]
    owned.post("/api/health/checkin", json={"key": "mood", "chosen": []})  # tapped again: cleared
    assert {x["key"]: x["chosen"] for x in health(owned)["checkin"]["questions"]}["mood"] == []


def test_a_check_in_answer_must_be_one_of_its_choices(owned):
    assert owned.post("/api/health/checkin", json={"key": "mood", "chosen": ["Splendid"]}).status_code == 422


def test_editing_and_removing_a_night(owned):
    owned.put("/api/health/nights/2026-12-25", json={"start": "2026-12-24T22:00+11:00", "end": "2026-12-25T07:00+11:00"})
    night = next(n for n in health(owned)["sleep"]["nights"] if n["night"] == "2026-12-25")
    assert night["asleep_min"] == 540
    owned.delete("/api/health/nights/2026-12-25")
    assert "2026-12-25" not in [n["night"] for n in health(owned)["sleep"]["nights"]]


def test_adding_changing_and_removing_a_record(owned):
    new = owned.post("/api/health/records", json={"kind": "visit", "title": "GP", "due_day": "2027-01-08"}).json()
    owned.put(f"/api/health/records/{new['id']}", json={"title": "GP, script review"})
    assert "GP, script review" in [r["title"] for r in health(owned)["records"]]
    owned.delete(f"/api/health/records/{new['id']}")
    assert "GP, script review" not in [r["title"] for r in health(owned)["records"]]


def run_tick(client):
    from .conftest import run
    run(client.app.state.engine.health_tick())


EDITS = [("POST", "/api/health/doses/1"), ("POST", "/api/health/medicines/1/log"), ("POST", "/api/health/medicines/1/refill"),
         ("PUT", "/api/health/medicines/1"), ("PUT", "/api/health/medicines/1/schedule"), ("PUT", "/api/health/medicines/1/supply"),
         ("POST", "/api/health/checkin"), ("PUT", "/api/health/nights/2026-12-25"), ("DELETE", "/api/health/nights/2026-12-25"),
         ("POST", "/api/health/records"), ("PUT", "/api/health/records/1"), ("DELETE", "/api/health/records/1")]


def test_health_settings_show_and_save(owned):
    s = health(owned)["settings"]
    assert s["quiet"] == {"enabled": False, "start": "22:00", "end": "07:00"} and s["sleep_goal"] == 8
    owned.put("/api/health/settings", json={"quiet": {"enabled": True, "start": "22:30", "end": "06:30"},
                                            "checkins": {"enabled": True, "times": ["20:00"]}, "sleep_goal": 7.5})
    s = health(owned)["settings"]
    assert s["quiet"] == {"enabled": True, "start": "22:30", "end": "06:30"}
    assert s["checkins"]["enabled"] is True and s["checkins"]["times"] == ["20:00"] and s["sleep_goal"] == 7.5
    assert health(owned)["sleep"]["goal_min"] == 450


def test_health_settings_refuse_a_wrong_time(owned):
    assert owned.put("/api/health/settings", json={"quiet": {"enabled": True, "start": "25:00", "end": "06:30"}}).status_code == 422


def test_health_settings_wait_until_stimworld_has_the_log(tmp_path, client):
    wellbeing(tmp_path)
    assert client.put("/api/health/settings", json={"snooze_minutes": 10}).status_code == 409


def test_where_health_reminders_go_can_be_changed(owned):
    owned.put("/api/health/settings", json={"devices": ["mobile_app_phone"], "speakers": ["media_player.kitchen"],
                                            "tts_entity": "tts.home_assistant_cloud", "announce_only_home": False})
    s = health(owned)["settings"]
    assert (s["devices"], s["speakers"], s["tts_entity"], s["announce_only_home"]) == (
        ["mobile_app_phone"], ["media_player.kitchen"], "tts.home_assistant_cloud", False)


def test_settings_offer_speakers_and_voices(client, ha):
    ha.states["media_player.kitchen"] = {"entity_id": "media_player.kitchen", "state": "idle", "attributes": {"friendly_name": "Kitchen"}}
    ha.states["tts.home_assistant_cloud"] = {"entity_id": "tts.home_assistant_cloud", "state": "unknown", "attributes": {"friendly_name": "Cloud voice"}}
    out = client.get("/api/ha/options").json()
    assert {"entity_id": "media_player.kitchen", "name": "Kitchen"} in out["speaker"]
    assert {"entity_id": "tts.home_assistant_cloud", "name": "Cloud voice"} in out["tts"]


def test_pausing_and_resuming_health_reminders(owned):
    owned.put("/api/health/settings", json={"paused_until": "2026-12-26T09:00:00+11:00"})
    assert health(owned)["settings"]["paused_until"] == "2026-12-26T09:00:00+11:00"
    assert owned.put("/api/health/settings", json={"paused_until": "2026-12-26T09:00"}).status_code == 422  # needs its offset
    owned.put("/api/health/settings", json={"paused_until": None})
    assert health(owned)["settings"]["paused_until"] is None
