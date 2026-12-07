"""Today's calendar events, for the Schedule on Today.

Each Home Assistant calendar you choose belongs to Home or Work (Settings → Calendars), so it shows
with that side's tasks. Events are read for today every five minutes and kept in memory only:
title, times, location and a meeting link. Descriptions (often attendee lists) are never kept.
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


def event_for_today(ev: dict, calendar: str, context: str, day: date, tz: ZoneInfo) -> dict | None:
    start, all_day = _when(ev.get("start"), tz)
    end, _ = _when(ev.get("end"), tz)
    if start is None:
        return None
    end = end or start
    day_start = datetime.combine(day, time.min, tz)
    day_end = day_start + timedelta(days=1)
    if not (start < day_end and (end > day_start or end == start >= day_start)):
        return None  # not today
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
        last = (end - timedelta(days=1)).date() if end > start else start.date()
        out.update(start=start.date().isoformat(), end=last.isoformat(), days=(last - start.date()).days + 1)
    else:
        out.update(start=max(start, day_start).isoformat(), end=min(end, day_end).isoformat(),
                   continues=end > day_end, began=start < day_start)
    return out


def sort_key(e: dict) -> tuple:
    # all-day first (shorter spans first: a one-day event matters more than a month-long one), then by time
    return (0, e.get("days", 1), e["title"].lower()) if e["all_day"] else (1, e["start"], e["end"], e["title"].lower())


class Agenda:
    def __init__(self, fetch: Callable[[str, str, str], Awaitable[list[dict] | None]], tz: ZoneInfo) -> None:
        self.fetch = fetch
        self.tz = tz
        self.day: str | None = None
        self.events: list[dict] = []
        self.status: dict[str, dict] = {}  # calendar -> {ok, error, count}

    async def refresh(self, calendars: dict[str, str], now: datetime) -> bool:
        """Read today from each chosen calendar. True if what's shown changed."""
        day = now.astimezone(self.tz).date()
        start = datetime.combine(day, time.min, self.tz)
        end = start + timedelta(days=1)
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
            mine = [e for e in (event_for_today(ev, cal, ctx, day, self.tz) for ev in raw) if e]
            status[cal] = {"ok": True, "error": None, "count": len(mine)}
            events.extend(mine)
        events.sort(key=sort_key)
        changed = events != self.events or self.day != day.isoformat()
        self.events, self.day, self.status = events, day.isoformat(), status
        return changed
