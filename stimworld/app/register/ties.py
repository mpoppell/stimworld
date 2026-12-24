"""Ties and places (register)
For: ties between things (lent to, part of), where a task is, and making a thing from a task.
Remember: a task's main place is copied to items.thing_id; keep the two in step with _sync_main."""

from __future__ import annotations

from typing import Any
from ..db import NotFound
from ..work import ValidationError
from .basics import TIE_KINDS


class TiesPart:
    def tie(self, data: dict) -> dict:
        kind = data.get("kind")
        if kind not in TIE_KINDS:
            raise ValidationError("Choose connects via, part of a group, or lent to")
        a, b = self._row(int(data.get("from_id") or 0))["id"], self._row(int(data.get("to_id") or 0))["id"]
        if a == b:
            raise ValidationError("A thing can't connect to itself")
        if kind == "member_of" and self._row(b)["kind"] != "group":
            raise ValidationError("Choose a group to add it to")
        note = str(data["note"])[:500] if data.get("note") else None
        c = self.work.connections
        made = c.add(kind, ("thing", a), ("thing", b), note=note)
        if made["note"] != note:
            c.set(made["id"], note=note)
        if kind == "lent_to":
            self.db.run("UPDATE things SET status = 'lent' WHERE id = ? AND status = 'owned'", (a,))
        if kind == "lent_to" and getattr(self.work, "rules", None):
            self.work.rules.on_lent(made["id"], a, b)
        return self._tie_out(c.get(made["id"]))

    def untie(self, tie_id: int) -> None:
        row = self.work.connections.get(tie_id)
        if not row or row["kind"] not in TIE_KINDS:
            raise NotFound("That connection isn't there any more")
        with self.db.tx():
            self.work.connections.remove(row["id"])
            if row["kind"] == "lent_to" and not self.work.connections.rows("lent_to", a=("thing", row["a_id"])):
                self.db.run("UPDATE things SET status = 'owned' WHERE id = ? AND status = 'lent'", (row["a_id"],))

    def set_where(self, item_id: int, thing_id: Any, main: bool = True) -> dict:
        """Put a task on a place or thing as its main place (replacing the old main one), add another
        place (main=False), or, with no thing, take it off every place."""
        self.work._raw(item_id)
        c = self.work.connections
        with self.db.tx():
            if thing_id in (None, "", 0):
                self.db.run("DELETE FROM connections WHERE kind = 'where' AND a_kind = 'task' AND a_id = ?", (item_id,))
            else:
                tid = self._row(int(thing_id))["id"]
                if main:
                    self.db.run("DELETE FROM connections WHERE kind = 'where' AND a_kind = 'task' AND a_id = ? AND main = 1",
                                (item_id,))
                made = c.add("where", ("task", item_id), ("thing", tid))
                if main:
                    self._make_main(item_id, made["id"])
            self._sync_main(item_id)
        self.work.log("changed", item_id, {"fields": ["where"]})
        return self.work.item(item_id)

    def thing_from_task(self, item_id: int) -> dict:
        """A copy of a task as a thing on the wish list ("Buy screws"), connected to it. The task stays."""
        task = self.work._raw(item_id)
        details = {"notes": task["description"]} if task.get("description") else {}
        made = self.create({"name": task["title"], "status": "wishlist", "parent_id": task.get("thing_id"),
                            "details": details})
        self.work.connections.add("connected", ("task", task["id"]), ("thing", made["id"]))
        return self.thing(made["id"])

    def set_main_where(self, item_id: int, thing_id: int) -> dict:
        self.work._raw(item_id)
        row = self.work.connections.find("where", ("task", int(item_id)), ("thing", int(thing_id)))
        if not row:
            raise NotFound("That task isn't there")
        with self.db.tx():
            self._make_main(int(item_id), row["id"])
            self._sync_main(int(item_id))
        return self.work.item(item_id)

    def _make_main(self, item_id: int, connection_id: int) -> None:
        self.db.run("UPDATE connections SET main = (id = ?) WHERE kind = 'where' AND a_kind = 'task' AND a_id = ?",
                    (connection_id, item_id))

    def _sync_main(self, item_id: int) -> None:
        """items.thing_id is a copy of the main place (the first place, if none is marked main)."""
        rows = self.work.connections.rows("where", a=("task", item_id))
        main = next((r for r in rows if r["main"]), rows[0] if rows else None)
        if main and not main["main"]:
            self._make_main(item_id, main["id"])
        self.db.run("UPDATE items SET thing_id = ?, updated_at = ? WHERE id = ?",
                    (main["b_id"] if main else None, self.work._now_iso(), item_id))
