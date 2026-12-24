"""Timing (schedule)
For: when doses are due on a day, how many at each time, how reminders nag, and quiet hours.
Remember: times are local to the person's time zone."""

from __future__ import annotations

from datetime import date
from datetime import datetime
from datetime import time
from datetime import timedelta
from zoneinfo import ZoneInfo
from .defaults import NAG_PRESETS


def number_for_day(state: dict | None, day: date) -> float | None:
    """A sensor's number for a day. Forecast-style sensors (Google pollen) list values by date,
    and their main value can still be yesterday's just after midnight, so a dated entry wins."""
    if not state:
        return None
    for f in (state.get("attributes") or {}).get("forecast") or []:
        if isinstance(f, dict) and f.get("date") == day.isoformat():
            try:
                return float(f.get("value"))
            except (TypeError, ValueError):
                return None
    value = state.get("state")
    if value == "on":
        return 1.0
    if value == "off":
        return 0.0
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def first_unplug(history: list[dict], earliest: datetime, min_hours: float) -> datetime | None:
    """When the phone first came off the charger at or after `earliest`, having charged at least
    `min_hours`. history: states oldest first, each with 'state' and 'last_changed'."""
    on_since = None
    last = None
    for h in history:
        st = h.get("state")
        if st in ("unavailable", "unknown", None):
            continue
        try:
            at = datetime.fromisoformat(h.get("last_changed") or h.get("last_updated"))
        except (TypeError, ValueError):
            continue
        if st == "on":
            if last != "on":
                on_since = at
        elif last == "on" and on_since is not None:
            if at >= earliest and (at - on_since) >= timedelta(hours=min_hours):
                return at
            on_since = None
        last = st
    return None


def nag_params(s: dict) -> tuple[int | None, int | None]:
    """(minutes between repeats, number of repeats) for a schedule."""
    if s["nag"] == "custom":
        return s["nag_every"], s["nag_repeats"]
    p = NAG_PRESETS[s["nag"]]
    return p["every"], p["repeats"]


def runs_on(s: dict, day: date) -> bool:
    d = s["days"]
    if d["mode"] == "daily":
        return True
    if d["mode"] == "weekdays":
        return day.weekday() in d["weekdays"]
    start = date.fromisoformat(d["start"])
    return day >= start and (day - start).days % d["every"] == 0


def due_times(s: dict, day: date, tz: ZoneInfo) -> list[tuple[str, datetime, datetime | None]]:
    """(local "HH:MM", due datetime, latest datetime or None) for each dose on a day."""
    if not runs_on(s, day):
        return []
    out = []
    latest = None
    if s["latest_time"]:
        h, m = map(int, s["latest_time"].split(":"))
        latest = datetime.combine(day, time(h, m), tz)
    for t in s["times"]:
        h, m = map(int, t.split(":"))
        due = datetime.combine(day, time(h, m), tz)
        out.append((t, due, latest if latest and latest > due else None))
    return out


def amount_at(s: dict, hhmm: str):
    """How many to take at this time, or None for the medication's usual number."""
    return (s.get("amounts") or {}).get(hhmm)


def is_paused(settings: dict, now: datetime) -> bool:
    until = settings.get("paused_until")
    return bool(until) and datetime.fromisoformat(until) > now


def in_quiet_hours(settings: dict, local_now: datetime) -> bool:
    q = settings["quiet"]
    if not q["enabled"]:
        return False
    now = local_now.strftime("%H:%M")
    start, end = q["start"], q["end"]
    if start == end:
        return False
    if start < end:
        return start <= now < end
    return now >= start or now < end  # crosses midnight


def describe_time(hhmm: str) -> str:
    h, m = map(int, hhmm.split(":"))
    suffix = "am" if h < 12 else "pm"
    return f"{h % 12 or 12}:{m:02d}{suffix}" if m else f"{h % 12 or 12}{suffix}"


def add_minutes(dt: datetime, minutes: int) -> datetime:
    return dt + timedelta(minutes=minutes)
