"""Engine basics (engine)
For: how often each background job runs, the Home Assistant event names, and two small date helpers.
Remember: change a timing here, not in the part that uses it."""

from __future__ import annotations

from datetime import datetime
import logging


log = logging.getLogger("app.engine")


TICK_SECONDS = 5


PRESENCE_SECONDS = 60


TODO_SECONDS = 300


EMAIL_SECONDS = 180


ASANA_SECONDS = 300


AGENDA_SECONDS = 300


OVERRIDE_KEY = "context_override"


UPDATED_EVENT = "stimworld_updated"


TIMER_EVENT = "stimworld_timer"


CONTEXT_EVENT = "stimworld_context"


ACTION_PREFIX = "STIMWORLD_"


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


def _covers_day(event: dict, day: str) -> bool:
    start = event.get("start") or {}
    end = event.get("end") or {}
    s = start.get("date") or (start.get("dateTime") or "")[:10] if isinstance(start, dict) else str(start)[:10]
    e = end.get("date") or (end.get("dateTime") or "")[:10] if isinstance(end, dict) else str(end)[:10]
    if not s:
        return False
    if isinstance(end, dict) and end.get("date"):
        return s <= day < e  # all-day events end the day after
    return s <= day <= (e or s)
