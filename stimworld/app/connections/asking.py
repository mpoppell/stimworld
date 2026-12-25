"""Asking (connections)
For: a task waiting on a meeting: noticing the meeting has ended, the open questions, and the answer.
Remember: `asked` holds the end time the question is about, and "answered:" before it once answered,
so a recurring meeting asks again after its next occasion and a one-off is asked once."""

from __future__ import annotations

from datetime import datetime

ANSWERED = "answered:"


def _when(text: str | None) -> datetime | None:
    try:
        return datetime.fromisoformat(str(text)) if text else None
    except ValueError:
        return None


class AskingPart:
    def _waiting_on_meetings(self) -> list[dict]:
        return self.db.all(
            "SELECT c.id, c.a_id, c.b_id, c.asked, c.created_at, m.end, m.title AS meeting_title, i.title AS task_title "
            "FROM connections c JOIN meetings m ON m.id = c.b_id JOIN items i ON i.id = c.a_id "
            "WHERE c.kind = 'dependency' AND c.a_kind = 'task' AND c.b_kind = 'meeting' AND COALESCE(c.met, 0) = 0 "
            "AND i.status = 'open' AND i.waiting = 1")

    def due_asks(self, now: datetime) -> list[dict]:
        """Meetings that have ended since the task started waiting and haven't been asked about: mark them asked."""
        due = []
        for r in self._waiting_on_meetings():
            end, made = _when(r["end"]), _when(r["created_at"])
            if not end or end > now or (made and made > end) or r["asked"] in (r["end"], ANSWERED + str(r["end"])):
                continue
            self.db.run("UPDATE connections SET asked = ? WHERE id = ?", (r["end"], r["id"]))
            due.append(r)
        return due

    def open_asks(self) -> list[dict]:
        return [{"connection_id": r["id"], "task_id": r["a_id"], "task_title": r["task_title"],
                 "meeting_id": r["b_id"], "meeting_title": r["meeting_title"]}
                for r in self._waiting_on_meetings() if r["asked"] and r["asked"] == r["end"]]

    def answer_ask(self, connection_id: int, ready: bool) -> int:
        """Ready: the meeting is met and the task may go ahead. Not yet: wait, and don't ask about this occasion again."""
        row = self.db.one("SELECT c.*, m.end FROM connections c JOIN meetings m ON m.id = c.b_id "
                          "WHERE c.id = ? AND c.kind = 'dependency' AND c.b_kind = 'meeting'", (connection_id,))
        if not row:
            raise LookupError("No such meeting to wait on")
        if ready:
            self.db.run("UPDATE connections SET met = 1, asked = ? WHERE id = ?", (ANSWERED + str(row["end"]), connection_id))
        elif row["asked"] == row["end"]:
            self.db.run("UPDATE connections SET asked = ? WHERE id = ?", (ANSWERED + str(row["end"]), connection_id))
        return row["a_id"]
