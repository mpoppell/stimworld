"""Reminders on the calendar (engine)
For: each reminded task once, at its first reminder, with when it was done; and a reminder still waiting today.
Remember: read from the task history ("reminded") and the task itself, never stored twice. Later reminders and snoozes don't show."""

from __future__ import annotations

from datetime import datetime, timedelta

from .basics import _iso

DAYS_BACK = 35


class RemindersPart:
    def reminders(self) -> list[dict]:
        now = self.clock().astimezone(self.tz)
        since = _iso(datetime.combine(now.date() - timedelta(days=DAYS_BACK), datetime.min.time(), self.tz))
        fired = self.db.all(
            "SELECT a.item_id, MIN(a.at) AS at, i.status, i.completed_at FROM activity a JOIN items i ON i.id = a.item_id "
            "WHERE a.kind = 'reminded' AND i.status != 'gone' GROUP BY a.item_id HAVING MIN(a.at) >= ?", (since,))
        out = [{"item_id": r["item_id"], "at": r["at"], "done": r["completed_at"] if r["status"] == "done" else None, "later": False}
               for r in fired]
        end = _iso(datetime.combine(now.date() + timedelta(days=1), datetime.min.time(), self.tz))
        shown = {r["item_id"] for r in out}
        waiting = self.db.all("SELECT id, remind_at FROM items WHERE status = 'open' AND remind_at IS NOT NULL AND reminded_at IS NULL "
                              "AND remind_at > ? AND remind_at < ?", (_iso(now), end))
        out += [{"item_id": r["id"], "at": r["remind_at"], "done": None, "later": True} for r in waiting if r["id"] not in shown]
        return sorted(out, key=lambda r: datetime.fromisoformat(r["at"]))
