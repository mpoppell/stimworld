"""Worked records (engine)
For: each stretch of a timer on a task, for the calendar: the task, when it started and when it ended (none while it runs).
Remember: they're read from the timer's own time_entries, never stored twice. One task's rounds with only breaks between (no longer than the
long break, nothing else timed between) join into one record, which says how long was worked without the breaks. A deleted task (gone, or its entries without a task) shows none."""

from __future__ import annotations

from datetime import datetime, timedelta

from .basics import _iso

DAYS_BACK = 35  # about the Month view's reach


class WorkedPart:
    def worked(self) -> list[dict]:
        since = datetime.combine(self.clock().astimezone(self.tz).date() - timedelta(days=DAYS_BACK), datetime.min.time(), self.tz)
        rows = self.db.all("SELECT t.item_id, t.started_at, t.ended_at, i.title FROM time_entries t JOIN items i ON i.id = t.item_id "
                           "WHERE i.status != 'gone' AND t.started_at >= ? ORDER BY t.started_at, t.id", (_iso(since),))
        now = self.clock()
        gap = timedelta(minutes=self.timer.pomodoro_settings()["long_break"] + 1)
        out: list[dict] = []
        for r in sorted(rows, key=lambda r: datetime.fromisoformat(r["started_at"])):  # by real time, across the daylight-saving change too
            start = datetime.fromisoformat(r["started_at"])
            end = datetime.fromisoformat(r["ended_at"]) if r["ended_at"] else None
            seconds = int(((end or now) - start).total_seconds())
            last = out[-1] if out else None
            if last and last["item_id"] == r["item_id"] and last["end"] and start - datetime.fromisoformat(last["end"]) <= gap:
                last.update(end=r["ended_at"], seconds=last["seconds"] + seconds)  # the next round of the same session
            else:
                out.append({"item_id": r["item_id"], "start": r["started_at"], "end": r["ended_at"], "seconds": seconds,
                            "title": r["title"], "contexts": self.work.item(r["item_id"]).get("contexts") or []})
        return out
