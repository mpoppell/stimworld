"""History (work)
For: the activity log and undo.
Remember: every change writes one activity row; undo restores the saved columns for one action only (a change to many tasks is one action)."""

from __future__ import annotations

from ..access.current import user_id, viewer

from datetime import datetime
from datetime import timedelta
import json
from .basics import UNDO_COLUMNS, ValidationError, _iso


class HistoryPart:
    def log(self, kind: str, item_id: int | None, data: dict | None = None) -> None:
        self.db.run("INSERT INTO activity (at, kind, item_id, data) VALUES (?, ?, ?, ?)",
                    (_iso(self.clock()), kind, item_id, json.dumps(data or {})))

    def _save_undo(self, label: str, item_id: int, before: dict, streams: list[int] | None = None) -> None:
        snap = {k: before[k] for k in UNDO_COLUMNS}
        self.db.run("UPDATE undo SET used = 1 WHERE used = 0")
        self.db.run("INSERT INTO undo (at, label, data) VALUES (?, ?, ?)",
                    (_iso(self.clock()), label, json.dumps({"item_id": item_id, "before": snap, "streams": streams, "by": user_id()})))

    def _save_bulk_undo(self, label: str, befores: list[dict]) -> None:
        """One undo step for a change to many tasks: each task's saved columns and streams, as they were."""
        snaps = [{"item_id": b["id"], "before": {k: b[k] for k in UNDO_COLUMNS}, "streams": b["streams"]} for b in befores]
        self.db.run("UPDATE undo SET used = 1 WHERE used = 0")
        self.db.run("INSERT INTO undo (at, label, data) VALUES (?, ?, ?)",
                    (_iso(self.clock()), label, json.dumps({"items": snaps, "by": user_id()})))

    def pending_undo(self) -> dict | None:
        minutes = self.settings()["undo_minutes"]
        row = self.db.one("SELECT * FROM undo WHERE used = 0 ORDER BY id DESC LIMIT 1")
        if not row or not minutes:
            return None
        by = json.loads(row["data"] or "{}").get("by")
        v = viewer()
        if v is not None and by != v.user_id and not (by is None and v.everything):
            return None  # each account undoes only its own actions; Stimworld's own, only Everything accounts
        expires = datetime.fromisoformat(row["at"]) + timedelta(minutes=minutes)
        if expires <= self.clock():
            return None
        return {"id": row["id"], "label": row["label"], "at": row["at"], "expires_at": _iso(expires)}

    def undo(self) -> dict:
        pending = self.pending_undo()
        if not pending:
            raise ValidationError("Nothing to undo")
        with self.db.tx():
            row = self.db.one("SELECT * FROM undo WHERE id = ?", (pending["id"],))
            saved = json.loads(row["data"])
            for data in saved.get("items") or [saved]:  # a change to many tasks undoes them all
                self._restore(data, row["label"])
            self.db.run("UPDATE undo SET used = 1 WHERE id = ?", (row["id"],))
        return {"label": row["label"], "item": self.item(data["item_id"])}

    def _restore(self, data: dict, label: str) -> None:
        """Put one task's saved columns (and streams) back."""
        before = dict(data["before"])
        current = self._raw(data["item_id"])
        if current["status"] != "open" and before.get("status") == "open":
            self._take_back_copy(current)  # a repeating task's next one goes with the undo
        if current["source"] == "ha_todo":
            # put the to-do list back in step too
            now_extra = json.loads(current["extra"] or "{}")
            extra = json.loads(before.get("extra") or "{}")
            extra["todo_entity"] = now_extra.get("todo_entity") or extra.get("todo_entity")
            if now_extra.get("removed_remote") or (now_extra.get("push") == "add" and not current["source_id"]):
                extra["push"] = "add"
                self.db.run("UPDATE items SET source_id = NULL, key = ? WHERE id = ?",
                            (f"ha_todo:{extra['todo_entity']}:pending-{current['id']}", current["id"]))
            elif current["source_id"]:
                extra["push"] = "update"
            else:
                extra["push"] = now_extra.get("push")
            before["extra"] = json.dumps({k: v for k, v in extra.items() if v is not None})
        elif current["source"] in ("gmail", "asana"):
            extra = json.loads(before.get("extra") or "{}")
            extra["push"] = "update"  # star it again (or unstar), to match
            before["extra"] = json.dumps(extra)
        sets = ", ".join(f"{k} = :{k}" for k in before)
        self.db.run(f"UPDATE items SET {sets}, updated_at = :now WHERE id = :id",
                    {**before, "now": _iso(self.clock()), "id": data["item_id"]})
        if data.get("streams") is not None:
            self._set_streams(data["item_id"], data["streams"])
        if current["status"] != "open" and before.get("status") == "open":
            self.links.after_reopen(data["item_id"])  # what depends on it waits again
        self.log("undone", data["item_id"], {"label": label})

    def activity(self, limit: int = 100) -> list[dict]:
        rows = self.db.all("SELECT a.*, i.title FROM activity a LEFT JOIN items i ON i.id = a.item_id "
                           "ORDER BY a.id DESC LIMIT ?", (limit,))
        for r in rows:
            r["data"] = json.loads(r["data"] or "{}")
        return rows
