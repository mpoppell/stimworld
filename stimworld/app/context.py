"""Which context to show: Home, Work or Both.

Auto mode decides from the clock and where you are:

- At the Work zone: Work, at any time.
- Inside working hours on a working day (not a public holiday):
  at home (working from home) shows the WFH choice, Both by default;
  anywhere else shows Work.
- Otherwise: Home.

A choice made by hand holds until the automatic answer next changes, so picking Home at
16:30 on a WFH day lasts until 17:00, when auto would have switched anyway.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, time

CONTEXTS = ("home", "work", "both")
LABELS = {"home": "Home", "work": "Work", "both": "Both"}


@dataclass(frozen=True)
class Decision:
    context: str
    reason: str


def parse_hhmm(text: str, fallback: time) -> time:
    try:
        hours, minutes = str(text).split(":")[:2]
        return time(int(hours), int(minutes))
    except (ValueError, TypeError):
        return fallback


def in_working_hours(now: datetime, settings: dict, holiday: bool) -> bool:
    if holiday or now.weekday() not in settings.get("working_days", [0, 1, 2, 3, 4]):
        return False
    start = parse_hhmm(settings.get("work_start", "09:00"), time(9))
    end = parse_hhmm(settings.get("work_end", "17:00"), time(17))
    return start <= now.time() < end


def where(presence: str | None, settings: dict) -> str:
    """home, work, away or unknown, from a person or device tracker state."""
    if not presence or presence in ("unknown", "unavailable"):
        return "unknown"
    state = presence.strip().lower()
    if state == "home":
        return "home"
    zone = str(settings.get("work_zone_name") or "Work").strip().lower()
    if state == zone:
        return "work"
    return "away"


def auto_context(now: datetime, settings: dict, presence: str | None, holiday: bool) -> Decision:
    place = where(presence, settings)
    if place == "work":
        return Decision("work", "At work")
    if in_working_hours(now, settings, holiday):
        if place == "home":
            wfh = settings.get("wfh_context", "both")
            return Decision(wfh if wfh in CONTEXTS else "both", "Working from home")
        if place == "unknown":
            return Decision("work", "Working hours")
        return Decision("work", "Working hours, out")
    if holiday and now.weekday() in settings.get("working_days", [0, 1, 2, 3, 4]):
        return Decision("home", "Public holiday")
    return Decision("home", "Outside working hours")


def effective(auto: Decision, override: dict | None) -> tuple[Decision, dict | None, bool]:
    """The context to use, the override to keep (None to drop it) and whether it's manual.

    override = {"context": "home", "auto_when_set": "both"}
    """
    if override and override.get("context") in CONTEXTS:
        if override.get("auto_when_set") == auto.context:
            return Decision(override["context"], "Chosen by hand"), override, True
        return auto, None, False
    return auto, None, False


def visible(context: str, stream_contexts: set[str]) -> bool:
    """Is an item whose streams sit in these contexts shown in this context?
    An item with no stream shows everywhere so it can't get lost."""
    if context == "both" or not stream_contexts:
        return True
    return context in stream_contexts
