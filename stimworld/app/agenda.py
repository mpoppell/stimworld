"""Calendar events for the Schedule on Today and the Week board.

Each Home Assistant calendar you choose belongs to Home or Work (Settings → Calendars), so it shows
with that side's tasks. Events from Monday this week to the end of next week are read every five
minutes and kept in memory only: title, times, location and a meeting link. Descriptions (often
attendee lists) are never kept.
"""

from __future__ import annotations

import logging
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


def event_in_range(ev: dict, calendar: str, context: str, first: date, last: date, tz: ZoneInfo) -> dict | None:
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
    if all_day:
        last_day = (end - timedelta(days=1)).date() if end > start else start.date()
        out.update(start=start.date().isoformat(), end=last_day.isoformat(), days=(last_day - start.date()).days + 1)
    else:
        out.update(start=start.isoformat(), end=end.isoformat())
    return out


def event_for_today(ev: dict, calendar: str, context: str, day: date, tz: ZoneInfo) -> dict | None:
    return event_in_range(ev, calendar, context, day, day, tz)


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
            mine = [e for e in (event_in_range(ev, cal, ctx, first, last, self.tz) for ev in raw) if e]
            status[cal] = {"ok": True, "error": None, "count": len(mine)}
            events.extend(mine)
        events.sort(key=sort_key)
        changed = events != self.events or self.day != day.isoformat()
        self.events, self.day, self.status = events, day.isoformat(), status
        self.first, self.last = first.isoformat(), last.isoformat()
        return changed
