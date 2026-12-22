"""Meetings, remembered once something connects to them.

A meeting is one occasion of a calendar event (event_key, the agenda's id for it), a whole series
of one ("Every one": series_key), or not booked yet (neither, until it's matched to the calendar).
"""

from __future__ import annotations

from datetime import date, datetime
from typing import TYPE_CHECKING

from .connections import LinkError

if TYPE_CHECKING:
    from .work import Work


def series_key(event: dict) -> str:
    """The series an occasion belongs to: its calendar and id without the occurrence, or its title."""
    calendar = str(event.get("calendar") or "")
    parts = str(event.get("id") or "").split(":")
    uid = parts[1] if len(parts) >= 3 else ""
    return f"{calendar}:{uid}" if uid else f"{calendar}:title:{' '.join(str(event.get('title') or '').split()).lower()}"


class Meetings:
    def __init__(self, work: Work) -> None:
        self.work = work
        self.db = work.db

    def get(self, meeting_id: int) -> dict:
        row = self.db.one("SELECT * FROM meetings WHERE id = ?", (int(meeting_id),))
        if not row:
            raise LinkError("That meeting isn't there any more")
        return row

    def create(self, title: str, every: bool = False) -> dict:
        title = " ".join(str(title or "").split())[:200]
        if not title:
            raise LinkError("Give the meeting a name")
        now = self.work._now_iso()
        cur = self.db.run("INSERT INTO meetings (title, series_key, created_at, updated_at) VALUES (?, ?, ?, ?)",
                          (title, "unbooked" if every else None, now, now))
        return self.get(cur.lastrowid)

    def for_event(self, event: dict, every: bool = False) -> dict:
        """The meeting for this occasion, or for its whole series: found, or made."""
        title = " ".join(str(event.get("title") or "").split())[:200]
        start = str(event.get("start") or "") or None
        key = str(event.get("id") or (title + (start or "")))
        now = self.work._now_iso()
        if every:
            series = series_key(event)
            row = self.db.one("SELECT * FROM meetings WHERE series_key = ?", (series,))
            if row:
                return row
            cur = self.db.run("INSERT INTO meetings (title, start, end, all_day, calendar, series_key, created_at, "
                              "updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                              (title, start, event.get("end"), int(bool(event.get("all_day"))), event.get("calendar"),
                               series, now, now))
            return self.get(cur.lastrowid)
        row = self.db.one("SELECT * FROM meetings WHERE event_key = ?", (key,))
        if row:
            return row
        cur = self.db.run("INSERT INTO meetings (title, start, end, all_day, calendar, event_key, created_at, updated_at) "
                          "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                          (title, start, event.get("end"), int(bool(event.get("all_day"))), event.get("calendar"),
                           key, now, now))
        return self.get(cur.lastrowid)

    @staticmethod
    def sub(r: dict) -> str:
        """The short line under a meeting's name."""
        if r.get("off_calendar"):
            return "No longer on your calendar"
        if not r.get("start"):
            return "Not booked yet"
        start = str(r["start"])
        try:
            when = datetime.fromisoformat(start) if len(start) > 10 else date.fromisoformat(start)
        except ValueError:
            return start
        text = when.strftime("%a %-d %b") + (when.strftime(" %-I:%M%p").lower() if isinstance(when, datetime) else "")
        return f"next {text}" if r.get("series_key") else text
