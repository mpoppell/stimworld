"""Today's calendar events for the Schedule on Today."""

from datetime import datetime
from zoneinfo import ZoneInfo

from app.agenda import Agenda, event_for_today, join_link

from .conftest import run

TZ = ZoneInfo("Australia/Melbourne")
DAY = datetime(2026, 12, 7, 10, 0, tzinfo=TZ)

STANDUP = {"start": {"dateTime": "2026-12-07T15:30:00+11:00"}, "end": {"dateTime": "2026-12-07T16:00:00+11:00"},
           "summary": "BEP  Daily Stand-up", "uid": "u1", "recurrence_id": "u1_1", "location": "Microsoft Teams Meeting",
           "description": "To: lots of people\nJoin: https://teams.microsoft.com/meet/3187637?p=abc <https://teams.microsoft.com/meet/3187637?p=abc>"}
BLACKOUT = {"start": {"date": "2026-11-23"}, "end": {"date": "2027-01-28"}, "summary": "Comms blackout", "uid": "u2"}
ONE_DAY = {"start": {"date": "2026-12-07"}, "end": {"date": "2026-12-08"}, "summary": "Bin night", "uid": "u3"}
TOMORROW = {"start": {"dateTime": "2026-12-08T09:00:00+11:00"}, "end": {"dateTime": "2026-12-08T09:30:00+11:00"}, "summary": "Truddle"}
MORNING = {"start": {"dateTime": "2026-12-07T09:00:00+11:00"}, "end": {"dateTime": "2026-12-07T09:15:00+11:00"}, "summary": "Coffee"}
LATE = {"start": {"dateTime": "2026-12-07T23:00:00+11:00"}, "end": {"dateTime": "2026-12-08T01:00:00+11:00"}, "summary": "Release"}
CANCELLED = {**MORNING, "summary": "Gone", "status": "cancelled"}


def test_join_links():
    assert join_link("Microsoft Teams Meeting", STANDUP["description"]) == "https://teams.microsoft.com/meet/3187637?p=abc"
    assert join_link("https://meet.google.com/abc-defg-hij.") == "https://meet.google.com/abc-defg-hij"
    assert join_link("Room 11", "no link here") is None


def test_only_today_and_no_descriptions():
    ev = event_for_today(STANDUP, "calendar.wrk", "work", DAY.date(), TZ)
    assert ev["title"] == "BEP Daily Stand-up" and ev["start"] == "2026-12-07T15:30:00+11:00" and not ev["all_day"]
    assert ev["join"].startswith("https://teams.microsoft.com/meet/") and "description" not in ev
    assert event_for_today(TOMORROW, "calendar.wrk", "work", DAY.date(), TZ) is None
    long = event_for_today(BLACKOUT, "calendar.wrk", "work", DAY.date(), TZ)
    assert long["all_day"] and long["end"] == "2027-01-27" and long["days"] == 66
    late = event_for_today(LATE, "calendar.wrk", "work", DAY.date(), TZ)
    assert late["start"] == "2026-12-07T23:00:00+11:00" and late["end"] == "2026-12-08T01:00:00+11:00"
    assert event_for_today(CANCELLED, "calendar.wrk", "work", DAY.date(), TZ) is None


def test_agenda_reads_chosen_calendars_in_order():
    cals = {"calendar.wrk": [STANDUP, BLACKOUT, TOMORROW, LATE], "calendar.pops": [ONE_DAY, MORNING], "calendar.birthdays": [MORNING]}
    calls = []

    async def fetch(cal, start, end):
        calls.append((cal, start, end))
        return cals.get(cal) if cal != "calendar.broken" else None

    ag = Agenda(fetch, TZ)
    changed = run(ag.refresh({"calendar.wrk": "work", "calendar.pops": "home", "calendar.birthdays": "off", "calendar.broken": "home"}, DAY))
    assert changed and ag.day == "2026-12-07"
    # this week and next (Mon 7 Dec to Sun 20 Dec), by day, all-day first
    assert [e["title"] for e in ag.events] == ["Comms blackout", "Bin night", "Coffee", "BEP Daily Stand-up", "Release", "Truddle"]
    assert [e["context"] for e in ag.events] == ["work", "home", "home", "work", "work", "work"]
    assert calls[0][1] == "2026-12-07T00:00:00+11:00" and calls[0][2] == "2026-12-21T00:00:00+11:00"
    assert (ag.first, ag.last) == ("2026-12-07", "2026-12-20")
    assert "calendar.birthdays" not in [c[0] for c in calls]
    assert ag.status["calendar.broken"]["ok"] is False and ag.status["calendar.wrk"]["count"] == 4
    assert not run(ag.refresh({"calendar.wrk": "work", "calendar.pops": "home", "calendar.broken": "home"}, DAY))


def test_mid_week_reads_from_monday():
    async def fetch(cal, start, end):
        fetch.range = (start, end)
        return []
    run(Agenda(fetch, TZ).refresh({"calendar.wrk": "work"}, datetime(2026, 12, 10, 9, 0, tzinfo=TZ)))  # a Thursday
    assert fetch.range == ("2026-12-07T00:00:00+11:00", "2026-12-21T00:00:00+11:00")


def test_today_state_and_settings(client, engine, ha):
    ha.calendars["calendar.wrk"] = [STANDUP]
    ha.calendars["calendar.pops"] = [ONE_DAY]
    run(engine.refresh_agenda())
    ag = client.get("/api/state").json()["agenda"]
    assert [e["title"] for e in ag["events"]] == ["Bin night", "BEP Daily Stand-up"]
    r = client.patch("/api/settings", json={"calendars": {"calendar.wrk": "off", "calendar.pops": "home"}})
    assert [e["title"] for e in r.json()["agenda"]["events"]] == ["Bin night"]
    assert client.patch("/api/settings", json={"calendars": {"calendar.wrk": "maybe"}}).status_code == 422


def test_google_calendar_links():
    import base64
    from app.agenda import event_link, google_calendar_id
    assert google_calendar_id("me@gmail.com-abc123@group.calendar.google.com") == "abc123@group.calendar.google.com"
    assert google_calendar_id("me@gmail.com-me@gmail.com") == "me@gmail.com"
    assert google_calendar_id("calendar_1") is None
    link = event_link({"uid": "9h4kig9d@google.com"}, "me@gmail.com")
    token = link.split("eid=")[1]
    assert base64.urlsafe_b64decode(token + "=" * (-len(token) % 4)).decode() == "9h4kig9d me@gmail.com"
    # an occurrence of a repeating event opens that occurrence
    link = event_link({"uid": "abc@google.com", "recurrence_id": "abc_20261208T224500Z"}, "me@gmail.com")
    token = link.split("eid=")[1]
    assert base64.urlsafe_b64decode(token + "=" * (-len(token) % 4)).decode().startswith("abc_20261208T224500Z ")
    assert event_link({"uid": "local-uid-1"}, "me@gmail.com") is None
    assert event_link({"uid": "x@google.com"}, None) is None


def test_app_links_from_todo_descriptions():
    from app.work import app_link
    r = {"source": "ha_todo", "link": None,
         "description": "2 drops. From Wellbeing. Tick it off to log it as taken.\n\nOpen in Wellbeing: /hassio/ingress/882b0587_wellbeing_tracker"}
    assert app_link(r) == {"link": "/hassio/ingress/882b0587_wellbeing_tracker", "link_app": "Wellbeing"}
    assert app_link({"source": "ha_todo", "link": None, "description": "just notes"}) == {"link": None, "link_app": None}
    assert app_link({"source": "local", "link": "https://x", "description": ""})["link"] == "https://x"
