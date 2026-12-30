import pytest

from app.timer import TimerError

from .conftest import run


def test_pomodoro_cycle_with_long_break(engine, clock, ha):
    engine.work.update_settings({"notify_targets": ["notify.mobile_app_matthew_s_s26_ultra"]})
    item = engine.work.create_item({"title": "Write spec", "streams": ["projects"]})
    run(engine.timer_action("start", {"mode": "pomodoro", "item_id": item["id"]}))
    v = engine.timer.view()
    assert (v["phase"], v["status"], v["round"], v["remaining"]) == ("focus", "running", 1, 25 * 60)

    for round_no in range(1, 5):
        clock.advance(minutes=25)
        run(engine.tick())
        v = engine.timer.view()
        expected = "long_break" if round_no == 4 else "short_break"
        assert v["phase"] == expected and v["status"] == "running"
        assert v["round"] == round_no
        clock.advance(minutes=20 if round_no == 4 else 5)
        run(engine.tick())
        v = engine.timer.view()
        # focus doesn't start by itself: it waits for you
        assert (v["status"], v["next"]) == ("waiting", "focus")
        if round_no < 4:
            run(engine.timer_action("next"))
    assert engine.timer.seconds_for([item["id"]]) == {item["id"]: 4 * 25 * 60}
    notes = ha.notifications()
    assert notes[0]["title"] == "Stimworld · Focus round done" and "short break: 5 minutes" in notes[0]["message"]
    assert any("long break: 20 minutes" in n["message"] for n in notes)
    assert notes[1]["data"]["actions"][0]["action"] == "STIMWORLD_START_FOCUS"
    assert any(e[0] == "stimworld_timer" for e in ha.events)


def test_notification_button_starts_focus(engine, clock):
    run(engine.timer_action("start", {"mode": "pomodoro"}))
    clock.advance(minutes=30)
    run(engine.tick())
    assert engine.timer.view()["status"] == "waiting"
    run(engine.notification_action("STIMWORLD_START_FOCUS"))
    assert engine.timer.view()["phase"] == "focus"


def test_catch_up_after_downtime(engine, clock):
    engine.work.update_settings({"pomodoro": {"auto_start_focus": True}})
    run(engine.timer_action("start", {"mode": "pomodoro"}))
    clock.advance(minutes=25 + 5 + 10)
    run(engine.tick())
    v = engine.timer.view()
    assert v["phase"] == "focus" and v["remaining"] == 15 * 60 and v["round"] == 2


def test_pause_resume_skip_stop(engine, clock):
    item = engine.work.create_item({"title": "Email"})
    run(engine.timer_action("start", {"mode": "pomodoro", "item_id": item["id"]}))
    clock.advance(minutes=10)
    run(engine.timer_action("pause"))
    clock.advance(minutes=30)
    run(engine.timer_action("resume"))
    assert engine.timer.view()["remaining"] == 15 * 60
    clock.advance(minutes=5)
    run(engine.timer_action("skip"))
    assert engine.timer.view()["phase"] == "short_break"
    assert engine.timer.seconds_for([item["id"]])[item["id"]] == 15 * 60
    run(engine.timer_action("stop"))
    assert engine.timer.view()["status"] == "idle"
    with pytest.raises(TimerError):
        run(engine.timer_action("pause"))


def test_plain_timer_logs_time_and_one_at_a_time(engine, clock):
    a = engine.work.create_item({"title": "A"})
    b = engine.work.create_item({"title": "B"})
    run(engine.timer_action("start", {"mode": "timer", "item_id": a["id"]}))
    clock.advance(minutes=12)
    run(engine.timer_action("start", {"mode": "timer", "item_id": b["id"]}))  # stops A
    clock.advance(minutes=3)
    assert engine.timer.view()["elapsed"] == 180
    totals = engine.timer.seconds_for([a["id"], b["id"]])
    assert totals == {a["id"]: 720, b["id"]: 180}
    run(engine.item_action(b["id"], "complete"))  # completing stops its plain timer
    assert engine.timer.view()["status"] == "idle"


def test_long_running_timer_warns_once(engine, clock, ha):
    engine.work.update_settings({"notify_targets": ["notify.phone"], "timer_limit_hours": 2})
    run(engine.timer_action("start", {"mode": "timer"}))
    clock.advance(hours=2, minutes=1)
    run(engine.tick())
    run(engine.tick())
    assert [n["title"] for n in ha.notifications()] == ["Stimworld · Timer still running"]
