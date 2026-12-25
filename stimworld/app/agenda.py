"""Calendar events for the Schedule on Today and the Week board.

Each Home Assistant calendar you choose belongs to Home or Work (Settings → Calendars), so it shows
with that side's tasks. Events from Monday this week to the end of next week are read every five
minutes and kept in memory only: title, times, location and a meeting link. Descriptions (often
attendee lists) are never kept.
"""

from __future__ import annotations

import logging
import base64
import re
from datetime import date, datetime, time, timedelta
from typing import Any, Awaitable, Callable
from zoneinfo import ZoneInfo

log = logging.getLogger(__name__)
JOIN = re.compile(r"https://(?:teams\.microsoft\.com/(?:meet|l/meetup-join)/|meet\.google\.com/|[\w.-]*zoom\.us/j/|"
                  r"[\w.-]*webex\.com/)[^\s<>\"')\]]+", re.I)
CONTEXTS = ("home", "work")


def join_link(*texts: str | None) -> str | None:
    """The first online-meeting link in the location or description."""
    for text in texts:
        m = JOIN.search(text or "")
        if m:
            return m.group(0).rstrip(".,;")
    return None


def _when(value: Any, tz: ZoneInfo) -> tuple[datetime | None, bool]:
    """(start or end as a local datetime, all day?)"""
    if isinstance(value, dict):
        if value.get("dateTime"):
            value = value["dateTime"]
        elif value.get("date"):
            return datetime.combine(date.fromisoformat(value["date"]), time.min, tz), True
        else:
            return None, False
    text = str(value or "")
    if not text:
        return None, False
    if len(text) == 10:
        return datetime.combine(date.fromisoformat(text), time.min, tz), True
    dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    return (dt.replace(tzinfo=tz) if dt.tzinfo is None else dt.astimezone(tz)), False


def event_in_range(ev: dict, calendar: str, context: str, first: date, last: date, tz: ZoneInfo,
                   calendar_id: str | None = None) -> dict | None:
    """The event as Stimworld shows it, if it touches the days first..last (inclusive)."""
    start, all_day = _when(ev.get("start"), tz)
    end, _ = _when(ev.get("end"), tz)
    if start is None:
        return None
    end = end or start
    range_start = datetime.combine(first, time.min, tz)
    range_end = datetime.combine(last + timedelta(days=1), time.min, tz)
    if not (start < range_end and (end > range_start or end == start >= range_start)):
        return None
    if (ev.get("status") or "").lower() == "cancelled":
        return None
    title = " ".join(str(ev.get("summary") or "").split())[:200] or "(no title)"
    out = {
        "id": f"{calendar}:{ev.get('uid') or ''}:{ev.get('recurrence_id') or start.isoformat()}",
        "calendar": calendar, "context": context, "title": title,
        "all_day": all_day, "location": " ".join(str(ev.get("location") or "").split())[:120] or None,
        "join": join_link(ev.get("location"), ev.get("description")),
    }
    link = event_link(ev, calendar_id)
    # Google's own page for it, where it can be changed; otherwise Home Assistant's calendar
    out.update(link=link or "/calendar", link_app="Google Calendar" if link else "Home Assistant")
    if all_day:
        last_day = (end - timedelta(days=1)).date() if end > start else start.date()
        out.update(start=start.date().isoformat(), end=last_day.isoformat(), days=(last_day - start.date()).days + 1)
    else:
        out.update(start=start.isoformat(), end=end.isoformat())
    return out


def google_calendar_id(unique_id: str | None) -> str | None:
    """Home Assistant's Google calendars have unique ids "<account>-<calendar id>"; both have an @."""
    text = str(unique_id or "")
    for i, ch in enumerate(text):
        if ch == "-" and "@" in text[:i] and "@" in text[i + 1:]:
            return text[i + 1:]
    return None


def event_link(ev: dict, calendar_id: str | None) -> str | None:
    """Where to open (and edit) the event: Google Calendar's page for it, when it's from Google."""
    if not calendar_id:
        return None
    uid = str(ev.get("uid") or "")
    event_id = ev.get("recurrence_id") or (uid[: -len("@google.com")] if uid.endswith("@google.com") else None)
    if not event_id:
        return None
    token = base64.urlsafe_b64encode(f"{event_id} {calendar_id}".encode()).decode().rstrip("=")
    return f"https://calendar.google.com/calendar/event?eid={token}"


def event_for_today(ev: dict, calendar: str, context: str, day: date, tz: ZoneInfo) -> dict | None:
    return event_in_range(ev, calendar, context, day, day, tz)


def meeting_on(events: list[dict], now: datetime, gap_minutes: int = 5) -> dict | None:
    """The Work meeting on now, for pausing the pomodoro: {id, title, until}, or None.

    Only timed events from Work calendars count. One that starts within `gap_minutes` of another ending
    runs on from it, so back-to-back meetings are one stretch, and a short gap between two counts as the next.
    """
    gap = timedelta(minutes=gap_minutes)
    timed = sorted(((datetime.fromisoformat(e["start"]), datetime.fromisoformat(e["end"]), e) for e in events
                    if e.get("context") == "work" and not e.get("all_day") and e.get("end") and e["end"] > e["start"]),
                   key=lambda t: t[0])
    on = next(((s, e, ev) for s, e, ev in timed if s <= now < e), None)
    if on is None:
        on = next(((s, e, ev) for s, e, ev in timed if now < s <= now + gap
                   and any(e2 <= now and s - e2 <= gap for _, e2, _ in timed)), None)
    if on is None:
        return None
    until = on[1]
    for s, e, _ in timed:
        if s <= until + gap and e > until:
            until = e
    return {"id": on[2]["id"], "title": on[2]["title"], "until": until.isoformat()}


def monday_of(day: date) -> date:
    return day - timedelta(days=day.weekday())


def sort_key(e: dict) -> tuple:
    # by day; all-day first (shorter spans first: a one-day event matters more than a month-long one), then by time
    if e["all_day"]:
        return (e["start"], 0, e.get("days", 1), "", e["title"].lower())
    return (e["start"][:10], 1, 0, e["start"], e["title"].lower())


class Agenda:
    def __init__(self, fetch: Callable[[str, str, str], Awaitable[list[dict] | None]], tz: ZoneInfo) -> None:
        self.fetch = fetch
        self.tz = tz
        self.day: str | None = None     # the day it was read (it reads again when the day changes)
        self.first: str | None = None   # the days it covers: Monday this week ...
        self.last: str | None = None    # ... to Sunday next week
        self.events: list[dict] = []
        self.status: dict[str, dict] = {}  # calendar -> {ok, error, count}
        self.calendar_ids: dict[str, str | None] = {}  # calendar entity -> its Google calendar id (None: not Google)
        self.lookup: Callable[[str], Awaitable[str | None]] | None = None

    async def read_ahead(self, calendars: dict[str, str], now: datetime, days: int = 90) -> list[dict]:
        """Every event from today to `days` ahead, for matching remembered meetings. Not shown."""
        first = now.astimezone(self.tz).date()
        last = first + timedelta(days=days)
        start = datetime.combine(first, time.min, self.tz)
        end = datetime.combine(last + timedelta(days=1), time.min, self.tz)
        out: list[dict] = []
        for cal, ctx in calendars.items():
            if ctx not in CONTEXTS:
                continue
            raw = await self.fetch(cal, start.isoformat(), end.isoformat())
            out.extend(e for e in (event_in_range(ev, cal, ctx, first, last, self.tz, self.calendar_ids.get(cal))
                                   for ev in raw or []) if e)
        return sorted(out, key=sort_key)

    async def refresh(self, calendars: dict[str, str], now: datetime) -> bool:
        """Read this week and next from each chosen calendar. True if what's shown changed."""
        day = now.astimezone(self.tz).date()
        first = monday_of(day)
        last = first + timedelta(days=13)
        start = datetime.combine(first, time.min, self.tz)
        end = datetime.combine(last + timedelta(days=1), time.min, self.tz)
        events: list[dict] = []
        status: dict[str, dict] = {}
        for cal, ctx in calendars.items():
            if ctx not in CONTEXTS:
                continue
            raw = await self.fetch(cal, start.isoformat(), end.isoformat())
            if raw is None:
                status[cal] = {"ok": False, "error": "Couldn't read this calendar", "count": 0}
                events.extend(e for e in self.events if e["calendar"] == cal and self.day == day.isoformat())  # keep the last good read
                continue
            if not self.calendar_ids.get(cal) and self.lookup:
                found = await self.lookup(cal)  # asked again next time if it couldn't be found
                if found:
                    self.calendar_ids[cal] = found
            cid = self.calendar_ids.get(cal)
            mine = [e for e in (event_in_range(ev, cal, ctx, first, last, self.tz, cid) for ev in raw) if e]
            status[cal] = {"ok": True, "error": None, "count": len(mine)}
            events.extend(mine)
        events.sort(key=sort_key)
        marks = ("series", "meeting", "series_meeting")  # added by Meetings.refresh after each read
        bare = lambda es: [{k: v for k, v in e.items() if k not in marks} for e in es]  # noqa: E731
        changed = bare(events) != bare(self.events) or self.day != day.isoformat()
        self.events, self.day, self.status = events, day.isoformat(), status
        self.first, self.last = first.isoformat(), last.isoformat()
        return changed
