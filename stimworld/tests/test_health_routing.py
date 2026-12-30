"""Medicine reminders reach browsers: a browser in Health's "Where reminders go" gets the dose with its buttons, clearing
takes it off, and browsers found later are added there once."""
from app.health.wellbeing.db import Database
from app.health.wellbeing.engine import Engine

from .conftest import run
from .test_health_runner import EVENING, NOW, TZ, own, setup

BROWSER = "notify.work_laptop"


def browser_sends(ha, service="send_message"):
    return [d for (dom, svc, d) in ha.calls if dom == "html5" and svc == service]


def with_browser(tmp_path):
    runner, ha, clock = setup(tmp_path)
    runner.engine.save_person("u-pops", {"devices": ["mobile_app_phone", BROWSER]})
    runner.engine.browsers = {BROWSER}
    return runner, ha, clock


def test_a_dose_goes_to_a_browser_with_its_buttons(tmp_path):
    runner, ha, _ = with_browser(tmp_path)
    run(runner.tick())
    sent = browser_sends(ha)
    assert len(sent) == 1 and sent[0]["entity_id"] == BROWSER
    assert any(a["action"].startswith("WBT_") for a in sent[0]["actions"])
    assert "Open Wellbeing" not in sent[0]["message"]
    assert sent[0]["tag"] and sent[0]["icon"].endswith("/local/stimworld/icon.png")
    assert [d for (dom, svc, d) in ha.calls if dom == "notify" and svc == "send_message"] == []  # not as a plain notify


def test_clearing_a_dose_takes_it_off_the_browser(tmp_path):
    runner, ha, _ = with_browser(tmp_path)
    run(runner.tick())
    tag = browser_sends(ha)[0]["tag"]
    taken = next(a["action"] for a in browser_sends(ha)[0]["actions"] if "TAKEN" in a["action"])
    run(runner.handle_event("mobile_app_notification_action", {"action": taken}))
    assert {"entity_id": BROWSER, "tag": tag} in browser_sends(ha, "dismiss_message")


def test_a_new_browser_is_added_to_health_once(tmp_path, engine, clock):
    own(tmp_path, engine)
    Engine(Database(tmp_path / "health.db"), None, TZ, clock=lambda: NOW).save_person("u-pops", {"devices": ["mobile_app_phone"]})
    engine.ha.add_browser("work_laptop")
    clock.now = EVENING
    run(engine.health_tick())
    assert engine.health_runner.engine.get_person("u-pops")["devices"] == ["mobile_app_phone", BROWSER]
    assert engine.health_runner.engine.browsers == {BROWSER}
    engine.health_runner.engine.save_person("u-pops", {"devices": ["mobile_app_phone"]})  # Pops takes it off again
    engine._health_ticked = 0
    run(engine.health_tick())
    assert engine.health_runner.engine.get_person("u-pops")["devices"] == ["mobile_app_phone"]
