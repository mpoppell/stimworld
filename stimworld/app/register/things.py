"""Places and things (register)
For: making, changing and deleting places and things.
Remember: links go through safe_link before they're saved."""

from __future__ import annotations

from typing import Any
import json
from ..work import ValidationError
from .basics import KINDS, STATUSES, _clean_details


class ThingsPart:
    def create(self, data: dict) -> dict:
        name = " ".join(str(data.get("name") or "").split())[:200]
        if not name:
            raise ValidationError("Give it a name")
        kind = data.get("kind") or "thing"
        if kind not in KINDS:
            raise ValidationError("Choose what kind it is")
        status = data.get("status") or "owned"
        if status not in STATUSES:
            raise ValidationError("Status is owned, wish list, to sell, lent or gone")
        parent_id = self._check_parent(None, data.get("parent_id"))
        now = self.work._now_iso()
        top = self.db.one("SELECT MAX(sort_order) AS m FROM things WHERE parent_id IS ?", (parent_id,))
        cur = self.db.run(
            "INSERT INTO things (kind, name, parent_id, sort_order, status, details, airtable_id, created_at, updated_at) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (kind, name, parent_id, (top["m"] or 0) + 1, status, json.dumps(_clean_details(data.get("details"), link_keys=self._link_keys())),
             data.get("airtable_id") or None, now, now))
        return self.thing(cur.lastrowid)

    def update(self, thing_id: int, data: dict) -> dict:
        row = self._row(thing_id)
        changes: dict[str, Any] = {}
        if "name" in data:
            name = " ".join(str(data.get("name") or "").split())[:200]
            if not name:
                raise ValidationError("Give it a name")
            changes["name"] = name
        if "kind" in data:
            if data["kind"] not in KINDS:
                raise ValidationError("Choose what kind it is")
            changes["kind"] = data["kind"]
        if "status" in data:
            if data["status"] not in STATUSES:
                raise ValidationError("Status is owned, wish list, to sell, lent or gone")
            changes["status"] = data["status"]
        if "parent_id" in data:
            changes["parent_id"] = self._check_parent(row["id"], data["parent_id"])
        if "sort_order" in data:
            changes["sort_order"] = float(data["sort_order"])
        if "details" in data:
            changes["details"] = json.dumps(_clean_details(data["details"], json.loads(row["details"] or "{}"), self._link_keys()))
        if changes:
            sets = ", ".join(f"{k} = :{k}" for k in changes)
            self.db.run(f"UPDATE things SET {sets}, updated_at = :now WHERE id = :id",
                        {**changes, "now": self.work._now_iso(), "id": row["id"]})
            if "status" in changes and changes["status"] != row["status"]:
                if getattr(self.work, "rules", None):
                    self.work.rules.on_status(row["id"], changes["status"])
                self.work.links.after_thing_changed(row["id"])  # a task waiting on it may go ahead, or wait again
        return self.thing(row["id"])

    def delete(self, thing_id: int) -> dict:
        """Remove one place or thing. What was inside it moves up to where it was; its tasks stay, with no place."""
        row = self._row(thing_id)
        with self.db.tx():
            self.db.run("UPDATE things SET parent_id = ? WHERE parent_id = ?", (row["parent_id"], row["id"]))
            self.work.connections.drop_end(("thing", row["id"]))
            self.db.run("DELETE FROM things WHERE id = ?", (row["id"],))
        return self._out(row)
