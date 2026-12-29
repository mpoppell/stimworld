"""Worked records (engine)
For: each stretch of a timer on a task, for the calendar: the task, when it started and when it ended (none while it runs).
Remember: they're read from the timer's own time_entries, never stored twice. A deleted task (gone, or its entries without a task) shows none."""

from __future__ import annotations

from datetime import datetime, timedelta

from .basics import _iso

DAYS_BACK = 35  # about the Month view's reach


class WorkedPart:
    def worked(self) -> list[dict]:
        since = datetime.combine(self.clock().astimezone(self.tz).date() - timedelta(days=DAYS_BACK), datetime.min.time(), self.tz)
        rows = self.db.all("SELECT t.item_id, t.started_at, t.ended_at FROM time_entries t JOIN items i ON i.id = t.item_id "
                           "WHERE i.status != 'gone' AND t.started_at >= ? ORDER BY t.started_at, t.id", (_iso(since),))
        return [{"item_id": r["item_id"], "start": r["started_at"], "end": r["ended_at"]} for r in rows]
