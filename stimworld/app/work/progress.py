"""Progress (work)
For: completing, reopening, archiving, deleting, planning and moving tasks.
Remember: complete, archive and delete save an undo first; the others don't."""

from __future__ import annotations

import json
from .basics import FLAG_MARKERS, REMOVE_THERE, TWO_WAY, ValidationError, _iso, _order_key


class ProgressPart:
    def complete(self, item_id: int, by: str = "app") -> dict:
        row = self._raw(item_id)
        if row["status"] == "done":
            return self.item(item_id)
        if row["status"] != "open":
            raise ValidationError("Only open work can be completed")
        extra = json.loads(row["extra"] or "{}")
        extra["markers_before"] = {"focus_day": row["focus_day"], **{m: row[m] for m in FLAG_MARKERS}}
        if row["source"] in TWO_WAY and by == "app":
            extra["push"] = extra.get("push") or "update"
        with self.db.tx():
            self._save_undo(f"Completed {row['title']}", item_id, row)
            self.db.run(
                "UPDATE items SET status = 'done', completed_at = :now, completed_by = :by, in_progress = 0, "
                "waiting = 0, watching = 0, ongoing = 0, focus_day = NULL, extra = :extra, updated_at = :now "
                "WHERE id = :id",
                {"now": _iso(self.clock()), "by": by, "extra": json.dumps(extra), "id": item_id})
            self.log("completed", item_id, {"by": by})
            self.links.after_complete(item_id)
            if getattr(self, "rules", None):
                self.rules.on_task_done(item_id)
            self._repeat_after_complete(item_id)  # a repeating task: its copy for the next date
        return self.item(item_id)

    def reopen(self, item_id: int, by: str = "app") -> dict:
        """Restore: the reverse of Complete, at any time. Markers come back as they were."""
        row = self._raw(item_id)
        if row["status"] == "open":
            return self.item(item_id)
        extra = json.loads(row["extra"] or "{}")
        before = extra.pop("markers_before", None) or {}
        if row["source"] in TWO_WAY and by == "app" and (row["status"] == "done" or row["source"] == "gmail"):
            extra["push"] = extra.get("push") or "update"
            extra.pop("deleted", None)
        today = self.today().isoformat()
        with self.db.tx():
            self._take_back_copy(row)  # its next one, if repeating and unchanged
            extra.pop("repeat_next", None)
            self.db.run(
                "UPDATE items SET status = 'open', completed_at = NULL, completed_by = NULL, "
                "focus_day = :focus, in_progress = :ip, waiting = :w, watching = :wa, ongoing = :o, extra = :extra, "
                "updated_at = :now WHERE id = :id",
                {"focus": before.get("focus_day") if before.get("focus_day") == today else None,
                 "ip": before.get("in_progress", 0), "w": before.get("waiting", 0), "wa": before.get("watching", 0),
                 "o": before.get("ongoing", 0), "extra": json.dumps(extra), "now": _iso(self.clock()), "id": item_id})
            self.log("restored", item_id, {"by": by, "from": row["status"]})
            self.links.after_reopen(item_id)
        return self.item(item_id)

    def archive(self, item_id: int) -> dict:
        row = self._raw(item_id)
        extra = json.loads(row["extra"] or "{}")
        if row["source"] == "gmail":
            extra["push"] = "update"  # unstar it, so it doesn't come back
        with self.db.tx():
            self._save_undo(f"Archived {row['title']}", item_id, row)
            self.db.run("UPDATE items SET status = 'archived', extra = ?, updated_at = ? WHERE id = ?",
                        (json.dumps(extra), _iso(self.clock()), item_id))
            self.log("archived", item_id)
            self.links.after_complete(item_id)
        return self.item(item_id)

    def delete(self, item_id: int) -> dict:
        """Removed from every view. Kept for the undo window, and removed from its to-do list."""
        row = self._raw(item_id)
        extra = json.loads(row["extra"] or "{}")
        extra["deleted"] = True
        if row["source"] in REMOVE_THERE and row["source_id"]:
            extra["push"] = "remove"
        with self.db.tx():
            self._save_undo(f"Deleted {row['title']}", item_id, row)
            self.db.run("UPDATE items SET status = 'gone', extra = ?, updated_at = ? WHERE id = ?",
                        (json.dumps(extra), _iso(self.clock()), item_id))
            self.log("deleted", item_id)
            self.links.after_complete(item_id)
        return self.item(item_id)

    def plan(self, item_id: int, day: str | None = None, week: str | None = None) -> dict:
        return self.update_item(item_id, {"planned_day": day, "planned_week": week if not day else None})

    def _ordered_open(self) -> list[dict]:
        rows = self.db.all("SELECT id, weight, importance, created_at, key, source_rank, source_updated_at "
                           "FROM items WHERE status = 'open'")
        return sorted(rows, key=_order_key)

    def move(self, item_id: int, before_id: int | None = None, after_id: int | None = None) -> dict:
        """Put an item just before (or after) another in the shared order. Everything else keeps its
        relative order; items never ordered stay unordered unless they now sit above the moved one."""
        self._raw(item_id)
        rows = [r for r in self._ordered_open() if r["id"] != item_id]
        ids = [r["id"] for r in rows]
        if before_id is not None and before_id in ids:
            pos = ids.index(before_id)
        elif after_id is not None and after_id in ids:
            pos = ids.index(after_id) + 1
        else:
            pos = 0
        ids.insert(pos, item_id)
        weighted = {r["id"] for r in rows if r["weight"] is not None} | set(ids[: pos + 1])
        with self.db.tx():
            n = 0
            for iid in ids:
                if iid in weighted:
                    n += 1
                    self.db.run("UPDATE items SET weight = ? WHERE id = ?", (n * 1000.0, iid))
            self.log("moved", item_id, {"position": pos + 1})
        return self.item(item_id)
