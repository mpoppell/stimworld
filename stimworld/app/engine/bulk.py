"""Bulk (engine)
For: one change to many tasks at once: plan, unplan, stream, importance, focus, complete or archive.
Remember: each task goes through the same steps as its own route (so Asana, Gmail and to-do lists keep in step), and one undo step puts every task back."""

from __future__ import annotations

from ..work import ValidationError

CHANGES = ("planned_day", "planned_week", "unplan", "streams", "importance", "focus", "complete", "archive")
MOST = 200
SAYS = {"planned_day": "Planned", "planned_week": "Planned", "unplan": "Unplanned", "streams": "Moved", "importance": "Changed",
        "focus": "Changed focus on", "complete": "Completed", "archive": "Archived"}


class BulkPart:
    async def items_bulk(self, ids: list, change: dict) -> dict:
        if not isinstance(change, dict) or len(change) != 1 or next(iter(change)) not in CHANGES:
            raise ValidationError(f"Give one change: {', '.join(CHANGES)}")
        if not isinstance(ids, list) or not ids or len(ids) > MOST:
            raise ValidationError(f"Give between 1 and {MOST} tasks")
        ids = list(dict.fromkeys(int(i) for i in ids))
        (what, value), = change.items()
        befores = [{**self.work._raw(i), "streams": self.work.stream_ids(i)} for i in ids]  # missing → 404 before anything changes
        done: list[dict] = []
        try:
            for before in befores:
                await self._one(before["id"], what, value)
                done.append(before)
        finally:
            if done:
                n = len(done)
                self.work._save_bulk_undo(f"{SAYS[what]} {n} task{'' if n == 1 else 's'}", done)
                await self.changed("item")
        return {"changed": len(done)}

    async def _one(self, item_id: int, what: str, value) -> None:
        if what in ("complete", "archive"):
            if value:
                await self.item_action(item_id, what)
        elif what == "unplan":
            await self.item_update(item_id, {"planned_day": None, "planned_week": None})
        elif what == "planned_week":
            await self.item_update(item_id, {"planned_day": None, "planned_week": value})
        elif what == "focus":
            await self.item_markers(item_id, {"focus": bool(value)})
        else:
            await self.item_update(item_id, {what: value})
