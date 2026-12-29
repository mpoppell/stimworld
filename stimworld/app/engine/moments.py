"""Reminders on the calendar (engine)
For: each reminded task once, at its first reminder, with when it was done; and a reminder still waiting today.
Remember: read from the task history ("reminded") and the task itself, never stored twice. Later reminders and snoozes don't show.
Each carries its task's title and contexts, so a task finished weeks ago still draws on its day. The access filter decides who gets which."""

from __future__ import annotations

from datetime import datetime, timedelta

from .basics import _iso

DAYS_BACK = 35


class RemindersPart:
    def _shown_as(self, item_id: int, row) -> dict:
        """What a record needs to be drawn when its task is too old for the lists: its title and Home or Work."""
        return {"title": row["title"], "contexts": self.work.item(item_id).get("contexts") or []}

    def reminders(self) -> list[dict]:
        now = self.clock().astimezone(self.tz)
        since = _iso(datetime.combine(now.date() - timedelta(days=DAYS_BACK), datetime.min.time(), self.tz))
        firsts = self.db.all("SELECT item_id, MIN(at) AS at FROM activity WHERE kind = 'reminded' AND at >= ? GROUP BY item_id", (since,))
        out = []
        for f in firsts:  # each task's first reminder in the weeks the calendar shows
            i = self.db.one("SELECT status, completed_at, title, health FROM items WHERE id = ?", (f["item_id"],))
            if i and i["status"] != "gone":
                out.append({"item_id": f["item_id"], "at": f["at"], "done": i["completed_at"] if i["status"] == "done" else None,
                            "later": False, **self._shown_as(f["item_id"], i)})
        end = _iso(datetime.combine(now.date() + timedelta(days=1), datetime.min.time(), self.tz))
        shown = {r["item_id"] for r in out}
        waiting = self.db.all("SELECT id, remind_at, title, health FROM items WHERE status = 'open' AND remind_at IS NOT NULL "
                              "AND reminded_at IS NULL AND remind_at > ? AND remind_at < ?", (_iso(now), end))
        out += [{"item_id": r["id"], "at": r["remind_at"], "done": None, "later": True, **self._shown_as(r["id"], r)}
                for r in waiting if r["id"] not in shown]
        return sorted(out, key=lambda r: datetime.fromisoformat(r["at"]))
