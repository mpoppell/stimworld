"""Ends (connections)
For: what's at an end of a connection: checking it's there, and its title and the short line under it.
Remember: ends_info leaves out what's gone, so a list never shows a dead end. A medicine is Health's: only Everything accounts see one."""

from __future__ import annotations

from typing import Iterable
from .kinds import End, LinkError


class EndsPart:
    # Health's medicines, {id: name}: the engine sets this, since only app/health opens health.db
    medicines = staticmethod(lambda: {})

    def _exists(self, end: End) -> dict:
        kind, ident = end
        if kind == "task":
            row = self.db.one("SELECT id, title, status FROM items WHERE id = ?", (ident,))
            if not row or row["status"] == "gone":
                raise LinkError("That task isn't there any more")
        elif kind == "thing":
            row = self.db.one("SELECT id FROM things WHERE id = ?", (ident,))
            if not row:
                raise LinkError("That isn't in the Blueprint any more")
        elif kind == "medicine":
            if ident not in self.medicines():
                raise LinkError("That medicine isn't in Health")
            row = {"id": ident}
        else:
            row = self.db.one("SELECT id FROM meetings WHERE id = ?", (ident,))
            if not row:
                raise LinkError("That meeting isn't there any more")
        return row

    def ends_info(self, ends: Iterable[End]) -> dict[End, dict]:
        """Title, status and a short line under it, for each end that's still there (gone tasks left out)."""
        ends = set(ends)
        out: dict[End, dict] = {}
        for kind, table, cols in (("task", "items", "id, title, status, thing_id"),
                                  ("thing", "things", "id, name AS title, status, kind AS thing_kind, parent_id"),
                                  ("meeting", "meetings", "id, title, start, done, off_calendar, series_key")):
            ids = [i for k, i in ends if k == kind]
            if not ids:
                continue
            marks = ",".join("?" * len(ids))
            for r in self.db.all(f"SELECT {cols} FROM {table} WHERE id IN ({marks})", ids):
                if kind == "task" and r["status"] == "gone":
                    continue
                out[(kind, r["id"])] = {"kind": kind, "id": r["id"], "title": r["title"],
                                        "status": r.get("status") or ("done" if r.get("done") else "open"),
                                        "sub": self._sub(kind, r)}
        meds = [i for k, i in ends if k == "medicine"]
        if meds:
            names = self.medicines()
            for i in meds:
                if i in names:
                    out[("medicine", i)] = {"kind": "medicine", "id": i, "title": names[i], "status": "open", "sub": "Medicine"}
        return out

    def _sub(self, kind: str, r: dict) -> str | None:
        if kind == "thing" and r.get("parent_id"):
            p = self.db.one("SELECT name FROM things WHERE id = ?", (r["parent_id"],))
            return p["name"] if p else None
        if kind == "task" and r.get("thing_id"):
            p = self.db.one("SELECT name FROM things WHERE id = ?", (r["thing_id"],))
            return p["name"] if p else None
        if kind == "meeting":
            meetings = getattr(self.work, "meetings", None)
            return meetings.sub(r) if meetings else (r.get("start") or "Not booked yet")
        return None
