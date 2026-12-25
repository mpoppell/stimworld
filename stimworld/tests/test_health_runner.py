"""Once Stimworld has the health log, it sends the reminders, with Wellbeing's own logic."""

from datetime import datetime, timedelta, timezone

from app.health.runner import HealthRunner
from app.health.wellbeing.db import Database
from app.health.wellbeing.engine import Engine

from .conftest import run
from .test_health_view import NOW, TZ, wellbeing

EVENING = NOW + timedelta(hours=8, minutes=1)  # 8:01pm in Melbourne, just after the evening dose


class FakeHA:
    def __init__(self):
        self.calls, self.events = [], []

    async def call_service(self, domain, service, data):
        self.calls.append((domain, service, data))
        return True

    async def fire_event(self, event_type, data):
        self.events.append((event_type, data))
        return True

    async def get_states(self):
        return [{"entity_id": "person.pops", "state": "home", "attributes": {"user_id": "u-pops"}}]

    async def get_history(self, *a, **kw):
        return []


def setup(tmp_path, at=EVENING):
    wellbeing(tmp_path)
    Engine(Database(tmp_path / "health.db"), None, TZ, clock=lambda: NOW).save_person("u-pops", {"devices": ["mobile_app_phone"], "todo_list": "todo.health"})
    ha = FakeHA()
    clock = {"now": at}
    runner = HealthRunner(tmp_path / "health.db", ha, TZ, "/46bb3d1f_stimworld", lambda: clock["now"])
    return runner, ha, clock


def notifications(ha):
    return [d for (dom, svc, d) in ha.calls if dom == "notify"]


def test_a_due_dose_sends_wellbeings_notification(tmp_path):
    runner, ha, _ = setup(tmp_path)
    run(runner.tick())
    sent = notifications(ha)
    assert len(sent) == 1 and "Morning tablet" in sent[0]["title"] + sent[0]["message"]
    assert any(a["action"].startswith("WBT_") for a in sent[0]["data"]["actions"])


def test_tapping_opens_health_in_stimworld(tmp_path):
    runner, ha, _ = setup(tmp_path)
    run(runner.tick())
    assert notifications(ha)[0]["data"]["clickAction"] == "/46bb3d1f_stimworld#/health"


def test_a_phone_answer_with_wellbeings_action_name_is_logged_once(tmp_path):
    runner, ha, _ = setup(tmp_path)
    run(runner.tick())
    taken = next(a["action"] for a in notifications(ha)[0]["data"]["actions"] if "TAKEN" in a["action"])
    for _ in range(2):  # the phone can deliver the same answer twice
        run(runner.handle_event("mobile_app_notification_action", {"action": taken}))
    with runner.engine.db.connect() as conn:
        assert conn.execute("SELECT status FROM doses WHERE local_day = '2026-12-25'").fetchall()[0][0] == "taken"
        assert conn.execute("SELECT COUNT(*) FROM entries e JOIN trackers t ON t.id = e.tracker_id "
                            "WHERE t.kind = 'medication'").fetchone()[0] == 1


def test_no_health_events_or_todo_calls_reach_home_assistant(tmp_path):
    runner, ha, clock = setup(tmp_path)
    run(runner.tick())
    clock["now"] = datetime(2026, 12, 28, 1, 0, tzinfo=timezone.utc)  # running out by now
    run(runner.tick())
    assert ha.events == [] and not [c for c in ha.calls if c[0] == "todo"]


def test_reminders_carry_on_after_a_restart(tmp_path):
    runner, ha, clock = setup(tmp_path)
    run(runner.tick())
    again = HealthRunner(tmp_path / "health.db", ha, TZ, "/46bb3d1f_stimworld", lambda: clock["now"])
    ha.calls.clear()
    run(again.tick())
    assert notifications(ha) == []  # already sent, not sent twice


def own(tmp_path, engine):
    wellbeing(tmp_path)
    (tmp_path / "health-owner.json").write_text('{"owner": "stimworld", "since": "2026-12-25T01:00:00+00:00"}')


def test_nothing_is_sent_while_wellbeing_owns_the_log(tmp_path, engine, clock):
    wellbeing(tmp_path)
    clock.now = EVENING
    run(engine.health_tick())
    assert engine.health_runner is None and not [c for c in engine.ha.calls if c[0] == "notify"]


def test_owning_the_log_starts_reminders_even_after_a_restart(tmp_path, engine, clock):
    own(tmp_path, engine)
    clock.now = EVENING
    run(engine.health_tick())  # as after a restart: the owner file says Stimworld
    assert engine.health_runner is not None


def test_the_phones_answers_reach_the_reminders(tmp_path, engine, clock):
    own(tmp_path, engine)
    clock.now = EVENING
    run(engine.health_tick())
    seen = []

    async def heard(event_type, data):
        seen.append(data["action"])
    engine.health_runner.handle_event = heard
    run(engine.handle_event("mobile_app_notification_action", {"action": "WBT_TAKEN_1"}))
    run(engine.handle_event("mobile_app_notification_action", {"action": "STIMWORLD_START_NEXT"}))
    assert seen == ["WBT_TAKEN_1"]


def test_handing_back_stops_reminders(tmp_path, engine, clock):
    own(tmp_path, engine)
    run(engine.health_tick())
    (tmp_path / "health-owner.json").write_text('{"owner": "wellbeing", "since": null}')
    run(engine.health_owner_changed())
    assert engine.health_runner is None
