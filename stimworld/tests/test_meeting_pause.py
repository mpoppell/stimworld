"""Meetings pause the pomodoro: a Work meeting pauses a focus round, holds back the next one, and asks to resume."""

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from app.agenda import meeting_on

from .conftest import run

TZ = ZoneInfo("Australia/Melbourne")


def ev(title, start, minutes, context="work", all_day=False, id=None):
    """An event as the agenda keeps it. start is "HH:MM" on Monday 7 Dec 2026."""
    h, m = (int(x) for x in start.split(":"))
    s = datetime(2026, 12, 7, h, m, tzinfo=TZ)
    if all_day:
        return {"id": id or title, "calendar": "calendar.wrk", "context": context, "title": title, "all_day": True,
                "start": "2026-12-07", "end": "2026-12-07", "days": 1}
    return {"id": id or title, "calendar": "calendar.wrk", "context": context, "title": title, "all_day": False,
            "start": s.isoformat(), "end": (s + timedelta(minutes=minutes)).isoformat()}


def at(hhmm):
    h, m = (int(x) for x in hhmm.split(":"))
    return datetime(2026, 12, 7, h, m, tzinfo=TZ)


# ----- which meeting is on -----

def test_only_timed_work_meetings_count():
    events = [ev("Blackout", "00:00", 0, all_day=True), ev("Dentist", "10:00", 30, context="home"),
              ev("Stand-up", "10:15", 15)]
    assert meeting_on(events, at("10:05")) is None
    assert meeting_on(events, at("10:15"))["title"] == "Stand-up"
    assert meeting_on(events, at("10:30")) is None  # it's over at its end


def test_back_to_back_meetings_run_on():
    events = [ev("WIP", "09:30", 30), ev("Co-creation", "10:00", 30), ev("CRO", "10:33", 27), ev("Later", "11:30", 30)]
    m = meeting_on(events, at("09:45"))
    assert m["title"] == "WIP" and m["until"] == at("11:00").isoformat()  # gaps of 5 minutes or less join on
    assert meeting_on(events, at("10:31"))["title"] == "CRO"  # in the gap, the next one counts
    assert meeting_on(events, at("11:05")) is None


# ----- the pomodoro -----

def start_focus(engine, clock, meetings, task="Write spec", now="09:50"):
    engine.work.update_settings({"notify_targets": ["notify.phone"]})
    clock.now = at(now)
    engine.agenda.events = meetings
    item = engine.work.create_item({"title": task, "streams": ["projects"]})
    run(engine.timer_action("start", {"mode": "pomodoro", "item_id": item["id"]}))
    return item


def test_meeting_pauses_focus_and_offers_to_resume(engine, clock, ha):
    item = start_focus(engine, clock, [ev("Stand-up", "10:00", 15, id="wrk:1")])
    clock.now = at("10:00")
    run(engine.tick())
    v = engine.timer.view()
    assert v["status"] == "paused" and v["remaining"] == 15 * 60
    assert v["meeting"] == {"id": "wrk:1", "title": "Stand-up", "status": "on", "held": False}
    assert engine.timer.seconds_for([item["id"]])[item["id"]] == 10 * 60  # the meeting isn't logged as focus
    note = ha.notifications()[-1]
    assert note["title"] == "Stimworld · Paused for Stand-up"
    assert [a["action"] for a in note["data"]["actions"]] == ["STIMWORLD_RESUME", "STIMWORLD_STOP"]

    clock.now = at("10:10")
    run(engine.tick())
    assert engine.timer.view()["status"] == "paused"  # still in the meeting

    clock.now = at("10:15")
    run(engine.tick())
    v = engine.timer.view()
    assert v["status"] == "paused" and v["meeting"]["status"] == "over"  # it doesn't start again by itself
    note = ha.notifications()[-1]
    assert note["title"] == "Stimworld · Stand-up is over" and note["message"] == "Back to Write spec?"
    count = len(ha.notifications())
    clock.now = at("10:16")
    run(engine.tick())
    assert len(ha.notifications()) == count  # asks once

    run(engine.notification_action("STIMWORLD_RESUME"))
    v = engine.timer.view()
    assert v["status"] == "running" and v["remaining"] == 15 * 60 and not v.get("meeting")


def test_back_to_back_stays_paused_until_the_last(engine, clock, ha):
    start_focus(engine, clock, [ev("WIP", "10:00", 30), ev("Co-creation", "10:30", 30), ev("CRO", "11:03", 27)])
    for t in ("10:00", "10:30", "11:00", "11:20"):
        clock.now = at(t)
        run(engine.tick())
        assert engine.timer.view()["meeting"]["status"] == "on", t
    clock.now = at("11:30")
    run(engine.tick())
    assert engine.timer.view()["meeting"]["status"] == "over"
    assert ha.notifications()[-1]["title"] == "Stimworld · CRO is over"


def test_resuming_in_a_meeting_keeps_going(engine, clock):
    start_focus(engine, clock, [ev("Stand-up", "10:00", 30)])
    clock.now = at("10:00")
    run(engine.tick())
    run(engine.timer_action("resume"))  # you chose to keep focusing
    clock.now = at("10:05")
    run(engine.tick())
    v = engine.timer.view()
    assert v["status"] == "running" and not v.get("meeting")


def test_skipping_in_a_meeting_leaves_it_alone(engine, clock, ha):
    start_focus(engine, clock, [ev("Stand-up", "10:00", 30)])
    clock.now = at("10:00")
    run(engine.tick())
    run(engine.timer_action("skip"))  # straight to a break
    clock.now = at("10:30")
    run(engine.tick())
    v = engine.timer.view()
    assert v["phase"] == "short_break" and not v.get("meeting")
    assert not ha.notifications()[-1]["title"].endswith("is over")


def test_starting_in_a_meeting_isnt_paused(engine, clock):
    start_focus(engine, clock, [ev("Stand-up", "09:30", 60)])
    clock.now = at("09:55")
    run(engine.tick())
    assert engine.timer.view()["status"] == "running"


def test_break_and_home_events_left_alone(engine, clock):
    start_focus(engine, clock, [ev("Dentist", "10:00", 30, context="home"), ev("Stand-up", "10:16", 5)], now="09:50")
    clock.now = at("10:00")
    run(engine.tick())
    assert engine.timer.view()["status"] == "running"  # a Home event doesn't pause
    clock.now = at("10:15")
    run(engine.tick())  # focus ends, break starts
    clock.now = at("10:16")
    run(engine.tick())
    v = engine.timer.view()
    assert v["phase"] == "short_break" and v["status"] == "running"  # a break runs on through a meeting


def test_meeting_holds_the_next_focus_round(engine, clock, ha):
    engine.work.update_settings({"pomodoro": {"auto_start_focus": True}})
    start_focus(engine, clock, [ev("Stand-up", "10:17", 20)], now="09:50")
    clock.now = at("10:15")
    run(engine.tick())  # break starts
    clock.now = at("10:20")
    run(engine.tick())  # break ends during the meeting
    v = engine.timer.view()
    assert (v["status"], v["next"]) == ("waiting", "focus") and v["meeting"]["held"] is True
    assert ha.notifications()[-1]["message"] == "The next focus round waits until Stand-up ends."
    clock.now = at("10:37")
    run(engine.tick())
    assert ha.notifications()[-1]["title"] == "Stimworld · Stand-up is over"
    assert ha.notifications()[-1]["data"]["actions"][0]["action"] == "STIMWORLD_RESUME"
    run(engine.notification_action("STIMWORLD_RESUME"))
    assert engine.timer.view()["phase"] == "focus" and engine.timer.view()["status"] == "running"


def test_switched_off(engine, clock):
    engine.work.update_settings({"pomodoro": {"pause_for_meetings": False}})
    start_focus(engine, clock, [ev("Stand-up", "10:00", 15)])
    assert engine.work.settings()["pomodoro"]["pause_for_meetings"] is False
    clock.now = at("10:00")
    run(engine.tick())
    assert engine.timer.view()["status"] == "running"


def test_plain_timer_left_alone(engine, clock):
    clock.now = at("09:50")
    engine.agenda.events = [ev("Stand-up", "10:00", 15)]
    run(engine.timer_action("start", {"mode": "timer"}))
    clock.now = at("10:00")
    run(engine.tick())
    assert engine.timer.view()["status"] == "running"


def test_meeting_title_kept_from_home_assistant_entities(engine, clock):
    start_focus(engine, clock, [ev("Secret review", "10:00", 15)])
    clock.now = at("10:00")
    run(engine.tick())
    assert "Secret review" not in str(engine.overview()["timer"])
    assert engine.overview()["timer"]["meeting"] == {"status": "on", "held": False}
