"""Changing (connections)
For: adding, changing and removing connections, and dropping everything at an end.
Remember: add stores a connected pair once, whichever way round it was made."""

from __future__ import annotations

from typing import Any
from .kinds import ALLOWED, End, FIELDS, LinkError, as_end


class ChangingPart:
    def add(self, kind: str, a: Any, b: Any, **fields: Any) -> dict:
        if kind not in ALLOWED:
            raise LinkError("Choose how they're connected")
        a, b = as_end(a), as_end(b)
        if a == b:
            raise LinkError("Something can't connect to itself")
        froms, tos = ALLOWED[kind]
        if a[0] not in froms or b[0] not in tos:
            raise LinkError("Those two can't be connected that way")
        self._exists(a)
        self._exists(b)
        if kind == "connected" and b < a:
            a, b = b, a  # one row either way round
        exists = self.find(kind, a, b)
        if exists:
            if fields.get("origin") and exists["origin"] != fields["origin"]:
                self.db.run("UPDATE connections SET origin = ? WHERE id = ?", (fields["origin"], exists["id"]))
                exists["origin"] = fields["origin"]
            return exists
        cols = {k: v for k, v in fields.items() if k in FIELDS and v is not None}
        names = ", ".join(["kind", "a_kind", "a_id", "b_kind", "b_id", "created_at", *cols])
        values = [kind, a[0], a[1], b[0], b[1], self.work._now_iso(), *cols.values()]
        cur = self.db.run(f"INSERT INTO connections ({names}) VALUES ({', '.join('?' * len(values))})", values)
        return self.get(cur.lastrowid)

    def find(self, kind: str, a: End, b: End) -> dict | None:
        return self.db.one("SELECT * FROM connections WHERE kind = ? AND a_kind = ? AND a_id = ? AND b_kind = ? AND b_id = ?",
                           (kind, a[0], a[1], b[0], b[1]))

    def get(self, connection_id: int) -> dict | None:
        return self.db.one("SELECT * FROM connections WHERE id = ?", (int(connection_id),))

    def set(self, connection_id: int, **fields: Any) -> None:
        cols = {k: v for k, v in fields.items() if k in FIELDS}
        if cols:
            self.db.run(f"UPDATE connections SET {', '.join(f'{k} = ?' for k in cols)} WHERE id = ?",
                        [*cols.values(), int(connection_id)])

    def remove(self, connection_id: int) -> dict | None:
        row = self.get(connection_id)
        if row:
            self.db.run("DELETE FROM connections WHERE id = ?", (row["id"],))
        return row

    def drop_end(self, end: End) -> int:
        """Remove every connection of a thing or meeting that's being deleted."""
        kind, ident = end
        return self.db.run("DELETE FROM connections WHERE (a_kind = ? AND a_id = ?) OR (b_kind = ? AND b_id = ?)",
                           (kind, ident, kind, ident)).rowcount
