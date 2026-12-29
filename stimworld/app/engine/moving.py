"""Moving (engine)
For: moving the rest. Missed blocks (15 minutes past with no Start) and earlier days' timed leftovers go into the next free time:
no meeting, no other block, and work hours for a work task. The Move the rest button does it at once, without the wait.
Remember: called by BlocksPart on the minute tick, with the queue's memory `st` (kv "blocks"), which the caller saves.
A block missed twice in a day goes to the next day, and one you placed on a past time is left for an hour. The task being timed, timeless tasks and assigned tasks never move."""

from __future__ import annotations

from datetime import date, datetime, timedelta

from .basics import _iso

GRACE = 15
HELD = 60  # minutes a task placed by hand on a past time is left alone
DAY_END = 24 * 60
HOME_START = 8 * 60


def _up5(m: int) -> int:
    return -(-m // 5) * 5


class MovingPart:
    def _leftovers(self, today: str) -> list[dict]:
        rows = self.db.all(
            "SELECT id, title, planned_day, planned_time, estimate FROM items WHERE status = 'open' AND planned_day < ? "
            "AND planned_time IS NOT NULL AND NOT EXISTS (SELECT 1 FROM assigned a WHERE a.end_kind = 'task' AND a.end_id = items.id) "
            "ORDER BY planned_day, planned_time, id", (today,))
        return [{"id": r["id"], "length": int(r["estimate"] or 30)} for r in rows]

    def _busy_on(self, day: date) -> list[tuple[int, int]]:
        return [(b["start"], b["start"] + b["length"]) for b in self._blocks(day.isoformat())]

    def _fit(self, b: dict, earliest: int, day: date, busy: list[tuple[int, int]], today: date) -> tuple[date, int]:
        """The first free start for block b at or after `earliest` on `day`, moving on a day at a time when it doesn't fit."""
        work = self._is_work(b["id"])
        w_start, w_end = self._work_hours()
        for _ in range(21):
            if work and not self._workday(day):
                day, earliest = self._next_workday(day), 0
                continue
            spans = sorted(busy if day == today else self._busy_on(day))
            start, limit = _up5(max(earliest, w_start if work else HOME_START)), (w_end if work else DAY_END)
            moved = True
            while moved:
                moved = False
                for s, e in spans:
                    if start < e and start + b["length"] > s:
                        start, moved = _up5(e), True
            if start + b["length"] <= limit:
                return day, start
            day, earliest = day + timedelta(days=1), 0
        return day, earliest

    def place_in_focus(self, item_id: int) -> bool:
        """A Focus task with no time goes into today's next free gap from now, if one fits. Meetings and every placed task count as busy."""
        row = self.db.one("SELECT status, planned_time, estimate FROM items WHERE id = ?", (item_id,))
        if not row or row["status"] != "open" or row["planned_time"]:
            return False
        now = self.clock().astimezone(self.tz)
        today, minute = now.date(), now.hour * 60 + now.minute
        busy = list(self._meetings(today.isoformat())) + [(b["start"], b["start"] + b["length"]) for b in self._blocks(today.isoformat())]
        b = {"id": item_id, "length": int(row["estimate"] or 30)}
        day, start = self._fit(b, _up5(minute), today, busy, today)
        if day != today:
            return False
        self.work.update_item(item_id, {"planned_day": today.isoformat(), "planned_time": f"{start // 60:02d}:{start % 60:02d}"})
        return True

    def _worked_today(self) -> set[int]:
        """Tasks timed today: Move the rest leaves them where they are."""
        start = datetime.combine(self.clock().astimezone(self.tz).date(), datetime.min.time(), self.tz)
        rows = self.db.all("SELECT DISTINCT item_id FROM time_entries WHERE item_id IS NOT NULL AND started_at >= ?", (_iso(start),))
        return {r["item_id"] for r in rows}

    def to_move(self) -> int:
        """How many the Move the rest button would move now: today's blocks whose time has passed, and earlier days' leftovers."""
        now = self.clock().astimezone(self.tz)
        minute, timing = now.hour * 60 + now.minute, self._timing()
        worked = self._worked_today()
        passed = [b for b in self._blocks(now.date().isoformat()) if b["start"] < minute and b["id"] != timing and b["id"] not in worked]
        return len(passed) + len(self._leftovers(now.date().isoformat()))

    def _placed_late(self, b: dict, now: datetime) -> bool:
        """Placed by hand onto a time that had already passed, within the last hour: it stays, as you put it."""
        row = self.db.one("SELECT updated_at FROM items WHERE id = ?", (b["id"],))
        changed = datetime.fromisoformat(row["updated_at"]).astimezone(self.tz) if row and row["updated_at"] else None
        start = now.replace(hour=b["start"] // 60, minute=b["start"] % 60, second=0, microsecond=0)
        return bool(changed and changed > start and changed > now - timedelta(minutes=HELD))

    async def move_rest(self, st: dict, grace: int = GRACE, earlier: bool = False) -> int:
        """Move today's missed blocks, and with `earlier` the leftovers of earlier days, into free time from now. Returns how many moved."""
        now = self.clock().astimezone(self.tz)
        today, minute = now.date(), now.hour * 60 + now.minute
        timing = self._timing()
        busy, missed, worked = list(self._meetings(today.isoformat())), [], self._worked_today()
        for b in self._blocks(today.isoformat()):
            if b["id"] == timing:
                busy.append((b["start"], max(minute, b["start"] + b["length"])))
            elif b["id"] in worked:  # worked on today: it stays as it is
                busy.append((b["start"], b["start"] + b["length"]))
            elif b["start"] < minute and b["start"] + grace <= minute and not (grace and self._placed_late(b, now)):
                missed.append(b)
            else:
                busy.append((b["start"], b["start"] + b["length"]))
        moving = (self._leftovers(today.isoformat()) if earlier else []) + missed
        if not moving:
            return 0
        befores = [{**self.work._raw(b["id"]), "streams": self.work.stream_ids(b["id"])} for b in moving]
        misses = st.setdefault("misses", {})
        for b in moving:
            if b in missed and grace:
                misses[str(b["id"])] = misses.get(str(b["id"]), 0) + 1
            if misses.get(str(b["id"]), 0) >= 2:
                day, start = self._fit(b, 0, today + timedelta(days=1), busy, today)
            else:
                day, start = self._fit(b, _up5(minute), today, busy, today)
            if day == today:
                busy.append((start, start + b["length"]))
            self._move(b["id"], day.isoformat(), f"{start // 60:02d}:{start % 60:02d}")
            st["asked"] = [i for i in st.get("asked", []) if i != b["id"]]
        n = len(moving)
        self.work._save_bulk_undo(f"Moved {n} task{'' if n == 1 else 's'} to free time", befores)
        await self.changed("item")
        return n
