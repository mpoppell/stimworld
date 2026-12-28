"""Inbox (work)
For: the new-work inbox: marking a task that arrived from outside as new, and taking it out once it's decided.
Remember: only unplanned tasks are marked; planning one takes it out (update_item), as do Seen and finishing it. Later keeps it, hidden until tomorrow."""

from __future__ import annotations

from datetime import timedelta

from .basics import _iso


class InboxPart:
    def mark_new(self, item_id: int) -> None:
        """A task that came from outside (Asana, Gmail, a to-do list or an automation), if it isn't planned."""
        self.db.run("UPDATE items SET inbox = ? WHERE id = ? AND planned_day IS NULL AND planned_week IS NULL AND source != 'health'",
                    (_iso(self.clock()), item_id))

    def inbox_seen(self, item_id: int) -> dict:
        self._raw(item_id)
        self.db.run("UPDATE items SET inbox = NULL, inbox_after = NULL WHERE id = ?", (item_id,))
        return self.item(item_id)

    def inbox_back(self, item_id: int) -> dict:
        """Back to the Inbox, to decide again: its plan comes off (from the week's replay)."""
        self._raw(item_id)
        self.update_item(item_id, {"planned_day": None, "planned_week": None, "planned_time": None})
        self.db.run("UPDATE items SET inbox = ?, inbox_after = NULL WHERE id = ?", (_iso(self.clock()), item_id))
        return self.item(item_id)

    def inbox_later(self, item_id: int) -> dict:
        self._raw(item_id)
        self.db.run("UPDATE items SET inbox_after = ? WHERE id = ? AND inbox IS NOT NULL",
                    ((self.today() + timedelta(days=1)).isoformat(), item_id))
        return self.item(item_id)
