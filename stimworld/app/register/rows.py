"""Rows (register)
For: reading one place or thing, and checking where it sits in the tree.
Remember: _out is the one place a thing's outward shape is decided."""

from __future__ import annotations

from typing import Any
import json
from ..db import NotFound
from ..work import ValidationError


class RowsPart:
    def _row(self, thing_id: int) -> dict:
        row = self.db.one("SELECT * FROM things WHERE id = ?", (int(thing_id),))
        if not row:
            raise NotFound("That place or thing isn't there any more")
        return row

    @staticmethod
    def _out(r: dict) -> dict:
        return {"id": r["id"], "kind": r["kind"], "name": r["name"], "parent_id": r["parent_id"],
                "sort_order": r["sort_order"], "status": r["status"], "details": json.loads(r["details"] or "{}"),
                "airtable_id": r["airtable_id"], "updated_at": r["updated_at"], "health": bool(r.get("health"))}

    @staticmethod
    def _tie_out(r: dict) -> dict:
        return {"id": r["id"], "kind": r["kind"], "from_id": r["a_id"], "to_id": r["b_id"], "note": r["note"]}

    def thing(self, thing_id: int) -> dict:
        return self._out(self._row(thing_id))

    def _descendants(self, thing_id: int) -> set[int]:
        found: set[int] = set()
        todo = [thing_id]
        while todo:
            kids = [r["id"] for r in self.db.all(
                f"SELECT id FROM things WHERE parent_id IN ({','.join('?' * len(todo))})", todo)]
            todo = [k for k in kids if k not in found]
            found.update(todo)
        return found

    def _check_parent(self, thing_id: int | None, parent: Any) -> int | None:
        if parent in (None, "", 0):
            return None
        parent_id = self._row(int(parent))["id"]
        if thing_id is not None and (parent_id == thing_id or parent_id in self._descendants(thing_id)):
            raise ValidationError("A thing can't go inside itself")
        return parent_id
