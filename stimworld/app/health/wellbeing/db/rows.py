"""Rows (db)
For: turning database rows into plain data, and the error for something that isn't there.
Remember: times are kept in UTC, as ISO text."""

from __future__ import annotations
import json
import re
import sqlite3
from datetime import datetime, timezone
from ..trackers import (
    ValidationError,
)


class NotFound(LookupError):
    pass

def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")

def parse_logged_at(value: str) -> tuple[str, str]:
    """Return (logged_at, local day) from an ISO timestamp that includes its UTC offset.

    The day is the person's local calendar date, taken from the offset they logged with.
    """
    try:
        dt = datetime.fromisoformat(value)
    except (TypeError, ValueError):
        raise ValidationError("logged_at must be an ISO date-time") from None
    if dt.tzinfo is None:
        raise ValidationError("logged_at must include a UTC offset")
    return dt.isoformat(timespec="seconds"), dt.date().isoformat()

def _slug(name: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "_", name.lower()).strip("_")
    return s[:40] or "tracker"

def _tracker_row(row: sqlite3.Row) -> dict:
    d = dict(row)
    d["config"] = json.loads(d["config"] or "{}")
    d["hidden"] = bool(d["hidden"])
    d.pop("user_id", None)
    return d

def _entry_row(row: sqlite3.Row) -> dict:
    d = dict(row)
    d["value_json"] = json.loads(d["value_json"]) if d["value_json"] else None
    d.pop("user_id", None)
    return d
