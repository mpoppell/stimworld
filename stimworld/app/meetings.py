"""Meetings, remembered once something connects to them.

A meeting is one occasion of a calendar event (event_key, the agenda's id for it), a whole series
of one ("Every one": series_key), or not booked yet (neither, until it's matched to the calendar).
"""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import TYPE_CHECKING

from .connections import LinkError

if TYPE_CHECKING:
    from .work import Work


COMMON = {"appointment", "meeting", "call", "with"}


def words(title: str) -> set[str]:
    """The words in a title worth matching on: 4 letters or more, not the common ones."""
    return {w for w in re.findall(r"[a-z]+", str(title or "").lower()) if len(w) >= 4 and w not in COMMON}


def _shares_a_word(a: str, b: str) -> bool:
    """A word in common, allowing for endings ("Dermatologist" and "Dermatology")."""
    for x in words(a):
        for y in words(b):
            stem = min(len(x), len(y), max(4, min(len(x), len(y)) - 3))
            if x[:stem] == y[:stem]:
                return True
    return False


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

    ahead: list[dict] = []  # the calendar read 90 days ahead, for suggesting matches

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

    # ----- keeping up with the calendar -----

    def refresh(self, events: list[dict], window: tuple[str, str] | None = None, ahead: bool = False) -> None:
        """Mark each event with its series and its own meeting, keep matched meetings' times up to date,
        and note those gone from the calendar within the days read (window: first and last day)."""
        if ahead:
            self.ahead = list(events)
        rows = self.db.all("SELECT * FROM meetings WHERE event_key IS NOT NULL OR (series_key IS NOT NULL "
                           "AND series_key != 'unbooked')")
        by_event = {r["event_key"]: r for r in rows if r["event_key"]}
        by_series = {r["series_key"]: r for r in rows if r["series_key"]}
        seen: set[int] = set()
        nxt: dict[int, dict] = {}
        now = self.work.clock().isoformat()
        ids = {e["id"] for e in events}
        uid_of = lambda key: ":".join(str(key).split(":")[:2]) if len(str(key).split(":")) >= 3 and str(key).split(":")[1] else None  # noqa: E731
        per_uid: dict[str, int] = {}
        for e in events:
            u = uid_of(e["id"])
            if u:
                per_uid[u] = per_uid.get(u, 0) + 1
        # a one-off moved to a new time gets a new id (its start is in it): find its meeting by calendar and uid,
        # when that meeting's old occasion isn't on the calendar any more and only one event has the uid
        moved = {uid_of(r["event_key"]): r for r in by_event.values()
                 if r["event_key"] not in ids and uid_of(r["event_key"])}
        for e in events:
            e["series"] = series_key(e)
            mine = by_event.get(e["id"])
            u = uid_of(e["id"])
            if not mine and u and u in moved and per_uid.get(u) == 1:
                mine = moved.pop(u)
                self.db.run("UPDATE meetings SET event_key = ? WHERE id = ?", (e["id"], mine["id"]))
                by_event.pop(mine["event_key"], None)
                mine = {**mine, "event_key": e["id"]}
                by_event[e["id"]] = mine
            e["meeting"] = mine["id"] if mine else None
            if mine:
                seen.add(mine["id"])
                if (mine["start"], mine["end"]) != (e.get("start"), e.get("end")):
                    self._times(mine["id"], e)
            series = by_series.get(e["series"])
            e["series_meeting"] = series["id"] if series else None
            if series and str(e.get("start") or "") >= now[:len(str(e.get("start") or ""))]:
                if series["id"] not in nxt or str(e["start"]) < str(nxt[series["id"]]["start"]):
                    nxt[series["id"]] = e
        for meeting_id, e in nxt.items():
            self._times(meeting_id, e)
        if window:
            first, last = window
            for r in by_event.values():
                inside = bool(r["start"]) and first <= str(r["start"])[:10] <= last
                gone = int(inside and r["id"] not in seen)
                if gone != r["off_calendar"]:
                    self.db.run("UPDATE meetings SET off_calendar = ? WHERE id = ?", (gone, r["id"]))

    def _times(self, meeting_id: int, e: dict) -> None:
        self.db.run("UPDATE meetings SET start = ?, end = ?, all_day = ?, off_calendar = 0, updated_at = ? WHERE id = ?",
                    (e.get("start"), e.get("end"), int(bool(e.get("all_day"))), self.work._now_iso(), meeting_id))

    def suggestions(self, meeting_id: int) -> list[dict]:
        """Calendar events that might be this unbooked meeting: they share a word with its name."""
        m = self.get(meeting_id)
        if m["event_key"] or (m["series_key"] and m["series_key"] != "unbooked"):
            return []
        seen, out = set(), []
        for e in self.ahead:
            key = series_key(e) if m["series_key"] else e["id"]
            if key not in seen and _shares_a_word(m["title"], e.get("title") or ""):
                seen.add(key)
                out.append(e)
        return sorted(out, key=lambda e: str(e.get("start") or ""))[:5]

    def match(self, meeting_id: int, event: dict, every: bool = False) -> dict:
        """This unbooked meeting is that calendar event (or its whole series). It keeps its own name."""
        m = self.get(meeting_id)
        key = series_key(event) if every else str(event.get("id") or "")
        if not key:
            raise LinkError("Choose the event on your calendar")
        self.db.run(f"UPDATE meetings SET {'series_key' if every else 'event_key'} = ?, "
                    f"{'event_key' if every else 'series_key'} = NULL, calendar = ?, updated_at = ? WHERE id = ?",
                    (key, event.get("calendar"), self.work._now_iso(), m["id"]))
        self._times(m["id"], event)
        return self.get(m["id"])

    def occurrence_connections(self, event: dict) -> list[dict]:
        """What's connected to this one occasion, then what's connected to its whole series."""
        out: list[dict] = []
        for col, key in (("event_key", event.get("id")), ("series_key", series_key(event))):
            row = self.db.one(f"SELECT id FROM meetings WHERE {col} = ?", (key,)) if key else None
            if row:
                out += self.work.connections.for_end(("meeting", row["id"]))
        return out
