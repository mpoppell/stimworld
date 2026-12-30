"""Basics (work)
For: the settings' defaults, the default streams, and small helpers for dates, slugs and links that every part uses.
Remember: a task's key never changes once made; links go through safe_link before they're saved."""

from __future__ import annotations

from datetime import date
from datetime import datetime
from datetime import timedelta
from typing import Any
import re
from ..timer import DEFAULT_POMODORO


IMPORTANCE = ("critical", "high", "normal", "low")


IMPORTANCE_RANK = {name: i for i, name in enumerate(IMPORTANCE)}


MARKERS = ("focus", "in_progress", "waiting", "watching", "ongoing")


FLAG_MARKERS = ("in_progress", "waiting", "watching", "ongoing")


SETTINGS_KEY = "settings"


DEFAULT_SETTINGS: dict[str, Any] = {
    "working_days": [0, 1, 2, 3, 4],
    "capacity_hours": [7.6, 7.6, 7.6, 7.6, 7.6, 0, 0],  # hours you can work each day, Monday first (the week's replay)
    "work_start": "09:00",
    "work_end": "17:00",
    "holiday_calendar": "calendar.holidays_in_australia",
    "presence_entity": "person.pops",
    "work_zone_name": "Work",
    "wfh_context": "both",
    "pomodoro": dict(DEFAULT_POMODORO),
    "timer_limit_hours": 4,
    "notify_targets": [],
    "notify_browsers_off": [],  # browsers (HTML5 notify entities) switched off; new ones are on
    "phone_for": {"home": False, "work": False, "streams": []},  # once a browser has joined, the phone only gets these
    "notify_pomodoro": True,
    "notify_reminders": True,
    "undo_minutes": 10,
    "focus_cap": 0,
    "default_stream": {"home": "chores", "work": "admin-meetings"},
    "email_stream": {"gmail": "life-admin", "outlook": "admin-meetings"},
    "email_done_archive": True,
    "gmail_bridge_url": "",
    "asana": {},
    "calendars": {"calendar.wrk": "work", "calendar.pops": "home"},  # calendar -> home, work or off
}


# Sources whose items are kept in step both ways: completing here changes them there.
TWO_WAY = ("ha_todo", "gmail", "asana")


# Sources where deleting a task here removes it there too (Asana: deleting only hides it here).
REMOVE_THERE = ("ha_todo", "gmail")


DEFAULT_STREAMS = [
    ("chores", "Chores", "home", "#b07a3a", None),
    ("shopping", "Shopping", "home", "#3f8f5f", "todo.shopping_list"),
    ("homelab", "Homelab", "home", "#4a6fa5", "todo.haos_list"),
    ("home-projects", "Home projects", "home", "#a0522d", None),
    ("life-admin", "Life admin", "home", "#7a6a9a", None),
    ("personal", "Personal", "home", "#c0577a", None),
    ("projects", "Projects", "work", "#2c7da0", None),
    ("development", "Development", "work", "#5b8c3a", None),
    ("design", "Design", "work", "#b5651d", None),
    ("support-bau", "Support & BAU", "work", "#a63d40", None),
    ("admin-meetings", "Admin & meetings", "work", "#6c757d", None),
]


ITEM_EDITABLE = ("title", "description", "link", "importance", "planned_day", "planned_week", "remind_at", "due",
                 "planned_time", "estimate")


UNDO_COLUMNS = ("status", "completed_at", "completed_by", "focus_day", "in_progress", "waiting", "watching",
                "ongoing", "extra", "planned_day", "planned_week", "planned_time")


ESTIMATES = (5, 600)  # minutes a task can be estimated at


class ValidationError(Exception):
    """Something the user can fix."""


def slug(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or "stream"


def _iso(dt: datetime) -> str:
    return dt.isoformat(timespec="seconds")


def _date(text: Any, field: str) -> str | None:
    if text in (None, ""):
        return None
    try:
        return date.fromisoformat(str(text)[:10]).isoformat()
    except ValueError:
        raise ValidationError(f"{field} must be a date") from None


APP_LINE = re.compile(r"^Open in ([^:\n]{1,40}): (/[^\s]*|https?://[^\s]+)\s*$", re.M)


def app_link(r: dict) -> dict:
    """The item's link, and the app it opens. A to-do item an app put on a list (Wellbeing, say) can
    end its description with "Open in Wellbeing: /hassio/ingress/…": that's its link, and the app's
    name says it can be closed from the row (the app hears about it)."""
    if r.get("link"):
        return {"link": r["link"], "link_app": None}
    if r.get("source") == "ha_todo" and r.get("description"):
        m = APP_LINE.search(r["description"])
        if m:
            return {"link": m.group(2), "link_app": m.group(1).strip()}
    return {"link": None, "link_app": None}


FROM_APP = re.compile(r"\bFrom ([A-Z][\w ]{0,30}?)\.", re.M)


def _list_name(entity: str | None) -> str:
    """todo.health -> Health: the to-do list's name, near enough, without asking Home Assistant."""
    name = (entity or "").split(".", 1)[-1].replace("_", " ").strip()
    return name[:1].upper() + name[1:] if name else "a to-do"


def syncs(r: dict, extra: dict, link_app: str | None) -> list[dict]:
    """The apps this task keeps in step with, for "Syncs:" under its title. Each: app, what goes
    across, and how: "auto" (saved and sent as you edit), "manual" (sent with Sync to …, Ctrl+S),
    or "in" (it came from there and nothing goes back)."""
    out: list[dict] = []
    source = r.get("source")
    entity = extra.get("todo_entity")
    if entity:
        out.append({"app": "Home Assistant", "how": "auto", "fields": ["title", "description"],
                    "what": f"On the {_list_name(entity)} to-do list: the title, notes, due date and ticking it off "
                            "sync both ways, as you edit."})
    if source == "ha_todo":
        app = link_app
        if not app:
            m = FROM_APP.search(r.get("description") or "")
            app = m.group(1).strip() if m else None
        if app and app.lower() != "home assistant":
            out.append({"app": app, "how": "auto", "fields": [],
                        "what": f"{app} put it on the list. Ticking it off here tells {app} (for a dose: logged as taken)."})
    if source == "asana":
        out.append({"app": "Asana", "how": "manual", "fields": ["title", "source_notes"],
                    "what": "The title and Asana's own fields below go to Asana with Sync to Asana (Ctrl+S). Completing, "
                            "restoring, subtasks and dependencies go straight away. Notes here stay in Stimworld."})
    if source == "gmail":
        out.append({"app": "Gmail", "how": "auto", "fields": [],
                    "what": "Completing or deleting it unstars the email; restoring stars it again."})
    if source == "outlook":
        out.append({"app": "Outlook", "how": "in", "fields": [],
                    "what": "Came from a flagged Outlook email. Nothing goes back to Outlook yet."})
    return out


def _hhmm(text: Any) -> str | None:
    """A time of day, "09:30", or None."""
    if text in (None, ""):
        return None
    m = re.fullmatch(r"([01]?\d|2[0-3]):([0-5]\d)", str(text).strip())
    if not m:
        raise ValidationError("Time must look like 09:30")
    return f"{int(m.group(1)):02d}:{m.group(2)}"


def _minutes(value: Any) -> int | None:
    if value in (None, ""):
        return None
    try:
        n = int(round(float(value)))
    except (TypeError, ValueError):
        raise ValidationError("An estimate is a number of minutes") from None
    if not ESTIMATES[0] <= n <= ESTIMATES[1]:
        raise ValidationError("Estimate between 5 minutes and 10 hours")
    return n


def _datetime(text: Any, field: str, tz) -> str | None:
    if text in (None, ""):
        return None
    try:
        dt = datetime.fromisoformat(str(text))
    except ValueError:
        raise ValidationError(f"{field} must be a date and time") from None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=tz)
    return _iso(dt)


def due_day(due: str | None, tz) -> date | None:
    """The local day something is due. A time with an offset (Asana's due_at is UTC) is moved to
    this timezone first: 22:15 UTC on the 8th is 9:15am on the 9th in Melbourne."""
    if not due:
        return None
    if len(due) > 10:
        try:
            moment = datetime.fromisoformat(due.replace("Z", "+00:00"))
        except ValueError:
            return date.fromisoformat(due[:10])
        if moment.tzinfo is not None and tz is not None:
            return moment.astimezone(tz).date()
        return moment.date()
    return date.fromisoformat(due)


def working_days_between(start: date, end: date, working_days: list[int]) -> int:
    """Working days after start up to and including end."""
    if end <= start:
        return 0
    days = 0
    d = start + timedelta(days=1)
    while d <= end and days < 400:
        if d.weekday() in working_days:
            days += 1
        d += timedelta(days=1)
    return days


def monday_of(d: date) -> date:
    return d - timedelta(days=d.weekday())


WEEKDAYS = {"mon": 0, "monday": 0, "tue": 1, "tues": 1, "tuesday": 1, "wed": 2, "wednesday": 2,
            "thu": 3, "thur": 3, "thurs": 3, "thursday": 3, "fri": 4, "friday": 4,
            "sat": 5, "saturday": 5, "sun": 6, "sunday": 6}


def _order_key(r: dict) -> tuple:
    """Your order first; then importance; then a source's own priority score (highest first) and
    how recently the source changed it; then oldest first."""
    w = r.get("weight")
    rank = r.get("source_rank")
    updated = r.get("source_updated_at") or ""
    return (0 if w is not None else 1, w if w is not None else 0,
            IMPORTANCE_RANK.get(r.get("importance"), 2),
            0 if rank is not None else 1, -(rank or 0), -_epoch(updated),
            r.get("created_at") or "", r.get("key") or "")


def _epoch(text: str) -> float:
    try:
        return datetime.fromisoformat(text.replace("Z", "+00:00")).timestamp() if text else 0.0
    except ValueError:
        return 0.0


def _one_line(text: Any) -> str:
    return " ".join(str(text or "").split())[:300]


SAFE_SCHEME = re.compile(r"(https?://|mailto:|tel:)", re.I)


def safe_link(text: Any) -> str | None:
    """An address people can tap: web, email or phone only. Anything else is refused."""
    text = str(text or "").strip()
    if not text:
        return None
    if not SAFE_SCHEME.match(text) or any(ord(c) < 32 or ord(c) == 127 for c in text):
        raise ValidationError("Links start with http://, https://, mailto: or tel:")
    return text[:2000]


def _colour(text: Any) -> str:
    text = str(text or "").strip()
    if re.fullmatch(r"#[0-9a-fA-F]{6}", text):
        return text.lower()
    return "#6c757d"


def _todo_entity(text: Any) -> str | None:
    text = str(text or "").strip()
    if not text:
        return None
    if not re.fullmatch(r"todo\.[a-z0-9_]+", text):
        raise ValidationError("A to-do list looks like todo.shopping_list")
    return text
