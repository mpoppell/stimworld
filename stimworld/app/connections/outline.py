"""Outline (connections)
For: the connections view: what's inside something and what it connects to, a level at a time.
Remember: it opens one level at a time; it never walks the whole tree."""

from __future__ import annotations

from typing import Any
from typing import Iterable
from .kinds import End, LinkError, as_end


class OutlinePart:
    def outline(self, end: Any, came_from: Any = None, seen: Iterable[Any] = ()) -> dict:
        """One level of the connections view: what's inside this end, then its connections grouped by kind.
        The end it was opened from isn't listed; ends already open higher up say so instead of opening."""
        end = as_end(end)
        top = self.ends_info([end]).get(end)
        if not top:
            raise LinkError("That isn't there any more")
        came = as_end(came_from) if came_from else None
        seen_set = {as_end(x) for x in seen if x}
        groups: dict[str, dict] = {}
        order: list[str] = []

        def add(label: str, kind: str, other: dict, connection: int | None) -> None:
            ident = (other["kind"], other["id"])
            if ident == came:
                return
            if label not in groups:
                groups[label] = {"kind": kind, "label": label, "count": 0, "rows": []}
                order.append(label)
            g = groups[label]
            g["count"] += 1
            row = {"end": other, "connection": connection}
            if ident in seen_set:
                row["shown_above"] = True
            else:
                row["inside"] = self._inside_count(ident, exclude=end)
            g["rows"].append(row)

        if end[0] == "thing":
            kids = [("thing", r["id"]) for r in self.db.all(
                "SELECT id FROM things WHERE parent_id = ? ORDER BY sort_order, name COLLATE NOCASE", (end[1],))]
            info = self.ends_info(kids)
            for k in kids:
                if k in info:
                    add("Inside", "inside", info[k], None)
        entries = self.for_end(end)
        contents = [e for e in entries if e["label"] == "Subtasks"]
        for e in contents + [e for e in entries if e["label"] != "Subtasks"]:
            add(e["label"], e["kind"], e["other"], e["id"])
        return {"top": top, "groups": [groups[label] for label in order]}

    def _inside_count(self, end: End, exclude: End) -> int:
        n = sum(1 for e in self.for_end(end) if (e["other"]["kind"], e["other"]["id"]) != exclude)
        if end[0] == "thing":
            n += self.db.one("SELECT COUNT(*) AS n FROM things WHERE parent_id = ?", (end[1],))["n"]
        return n
