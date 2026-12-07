from datetime import datetime

from app.context import auto_context, effective, visible
from app.work import DEFAULT_SETTINGS

from .conftest import TZ, run

S = DEFAULT_SETTINGS


def at(*args):
    return datetime(*args, tzinfo=TZ)


def test_wfh_in_hours_is_both():
    assert auto_context(at(2026, 12, 7, 10, 0), S, "home", False).context == "both"


def test_office_is_work_any_time():
    assert auto_context(at(2026, 12, 7, 10, 0), S, "Work", False).context == "work"
    assert auto_context(at(2026, 12, 12, 20, 0), S, "Work", False).context == "work"  # Saturday night


def test_evenings_and_weekends_are_home():
    assert auto_context(at(2026, 12, 7, 17, 0), S, "home", False).context == "home"
    assert auto_context(at(2026, 12, 7, 8, 59), S, "home", False).context == "home"
    assert auto_context(at(2026, 12, 12, 11, 0), S, "home", False).context == "home"


def test_out_during_hours_is_work_and_holidays_are_home():
    assert auto_context(at(2026, 12, 7, 11, 0), S, "not_home", False).context == "work"
    d = auto_context(at(2026, 12, 25, 11, 0), S, "home", True)
    assert (d.context, d.reason) == ("home", "Public holiday")


def test_wfh_choice_can_be_home_or_work():
    assert auto_context(at(2026, 12, 7, 10, 0), {**S, "wfh_context": "work"}, "home", False).context == "work"


def test_manual_choice_holds_until_auto_changes():
    auto = auto_context(at(2026, 12, 7, 16, 30), S, "home", False)
    override = {"context": "home", "auto_when_set": auto.context}
    decision, keep, manual = effective(auto, override)
    assert (decision.context, manual) == ("home", True) and keep
    later = auto_context(at(2026, 12, 7, 17, 0), S, "home", False)  # auto now says Home anyway
    decision, keep, manual = effective(later, override)
    assert keep is None and not manual and decision.context == "home"


def test_visible():
    assert visible("both", {"work"})
    assert visible("home", {"home", "work"})
    assert not visible("home", {"work"})
    assert visible("work", set())


def test_engine_uses_presence_and_holiday_calendar(engine, ha, clock):
    run(engine.refresh_presence())
    run(engine.refresh_holiday())
    assert engine.context_info()["context"] == "both"
    ha.states["person.pops"]["state"] = "Work"
    run(engine.refresh_presence())
    assert engine.context_info()["context"] == "work"
    clock.set(2026, 12, 25, 10, 0)
    ha.states["person.pops"]["state"] = "home"
    ha.calendars["calendar.holidays_in_australia"] = [
        {"summary": "Christmas Day", "start": {"date": "2026-12-25"}, "end": {"date": "2026-12-26"}}]
    run(engine.refresh_presence())
    run(engine.refresh_holiday())
    info = engine.context_info()
    assert info["holiday"] and info["context"] == "home"


def test_set_context_and_back_to_auto(engine, ha, clock):
    run(engine.refresh_presence())
    run(engine.set_context("work"))
    assert engine.context_info() | {} and engine.context_info()["context"] == "work"
    assert engine.context_info()["manual"]
    clock.set(2026, 12, 7, 17, 1)  # auto moves from Both to Home: the choice lapses
    info = engine.context_info()
    assert info["context"] == "home" and not info["manual"]
    run(engine.set_context("home"))
    run(engine.set_context("auto"))
    assert not engine.context_info()["manual"]
