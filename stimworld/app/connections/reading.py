"""Reading (connections)
For: the connections of a kind, between ends, or at one end.
Remember: every read goes through here, so who-can-see-what has one place."""

from __future__ import annotations

from typing import Any
from typing import Iterable
from .kinds import End, LABELS, as_end


class ReadingPart:
    def rows(self, kind: str | None = None, a: End | None = None, b: End | None = None) -> list[dict]:
        where, params = [], []
        if kind:
            where.append("kind = ?")
            params.append(kind)
        for side, end in (("a", a), ("b", b)):
            if end:
                where.append(f"{side}_kind = ? AND {side}_id = ?")
                params += [end[0], end[1]]
        return self.db.all(f"SELECT * FROM connections WHERE {' AND '.join(where) or '1'} ORDER BY id", params)

    def for_end(self, end: Any, kinds: Iterable[str] | None = None) -> list[dict]:
        """Everything connected to this end, both ways round, skipping ends that are gone."""
        end = as_end(end)
        kinds = list(kinds) if kinds else None
        sql = "SELECT * FROM connections WHERE ((a_kind = ? AND a_id = ?) OR (b_kind = ? AND b_id = ?))"
        params: list[Any] = [end[0], end[1], end[0], end[1]]
        if kinds:
            sql += f" AND kind IN ({','.join('?' * len(kinds))})"
            params += kinds
        rows = self.db.all(sql + " ORDER BY id", params)
        sides = [("a", (r["b_kind"], r["b_id"])) if (r["a_kind"], r["a_id"]) == end else ("b", (r["a_kind"], r["a_id"]))
                 for r in rows]
        info = self.ends_info(other for _, other in sides)
        out = []
        for r, (side, other) in zip(rows, sides):
            if other not in info:
                continue
            out.append({"id": r["id"], "kind": r["kind"], "label": LABELS[r["kind"]][0 if side == "a" else 1],
                        "side": side, "other": info[other], "ticked": r["ticked"], "main": r["main"],
                        "origin": r["origin"], "note": r["note"], "lead_days": r["lead_days"]})
        return out
