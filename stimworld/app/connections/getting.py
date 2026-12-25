"""To get (connections)
For: a task's To get list: ticking things off and whether all are got.
Remember: ticking is stored on the connection, so one thing can be on several lists."""

from __future__ import annotations

from .kinds import LinkError


class GettingPart:
    def tick(self, connection_id: int, ticked: bool) -> dict:
        """Tick (or untick) one entry on a task's To get list. A thing ticked off the wish list is Owned;
        a task ticked is done. Unticking undoes only what ticking changed. Nothing finishes the trip
        itself: all_got says when there's nothing left to get."""
        row = self.get(connection_id)
        if not row or row["kind"] != "get":
            raise LinkError("That isn't on a list to get any more")
        ticked = bool(ticked)
        with self.db.tx():
            changed = row["ticked_changed"]
            now = self.work._now_iso()
            if row["b_kind"] == "thing":
                thing = self.db.one("SELECT status FROM things WHERE id = ?", (row["b_id"],))
                if ticked and not row["ticked"]:
                    changed = int(bool(thing) and thing["status"] == "wishlist")
                    if changed:
                        self.db.run("UPDATE things SET status = 'owned', updated_at = ? WHERE id = ?", (now, row["b_id"]))
                elif not ticked and row["ticked"] and changed:
                    self.db.run("UPDATE things SET status = 'wishlist', updated_at = ? WHERE id = ? AND status = 'owned'",
                                (now, row["b_id"]))
                    changed = 0
            else:
                item = self.db.one("SELECT status FROM items WHERE id = ?", (row["b_id"],))
                if item and ticked and item["status"] == "open":
                    self.work.complete(row["b_id"])
                elif item and not ticked and item["status"] == "done":
                    self.work.reopen(row["b_id"])
            self.set(row["id"], ticked=int(ticked), ticked_changed=changed)
            if row["b_kind"] == "thing":
                self.work.links.after_thing_changed(row["b_id"])
        return {"connection": self.get(row["id"]), "all_got": self.all_got(row["a_id"])}

    def to_get(self, item_ids: list[int]) -> dict[int, list[dict]]:
        """Each task's To get list, in the order things were added."""
        out: dict[int, list[dict]] = {}
        if not item_ids:
            return out
        marks = ",".join("?" * len(item_ids))
        rows = self.db.all(f"SELECT * FROM connections WHERE kind = 'get' AND a_kind = 'task' AND a_id IN ({marks}) "
                           "ORDER BY id", list(item_ids))
        info = self.ends_info((r["b_kind"], r["b_id"]) for r in rows)
        for r in rows:
            other = info.get((r["b_kind"], r["b_id"]))
            if other:
                out.setdefault(r["a_id"], []).append({"connection": r["id"], "other": other, "ticked": r["ticked"]})
        return out

    def all_got(self, item_id: int, entries: list[dict] | None = None) -> bool:
        entries = self.to_get([item_id]).get(item_id, []) if entries is None else entries
        return bool(entries) and all(e["ticked"] for e in entries)
