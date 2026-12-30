"""Blocks (engine)
For: time blocks that track themselves. When a planned task's time comes Stimworld asks (Start · Skip); Start runs a pomodoro on it.
While a task is still being timed, later blocks that day move back past it and past meetings; a work block pushed past working hours
goes to the start of the next work day. Skip sends a block to the end of the day; finishing early offers the next one (Start now · Wait).
At the end of working hours a work task's timer stops, and it's asked again first thing the next work day.
Remember: runs on the minute tick (FocusPart.tick). Nothing is timed without a Start. Its memory of the day is kv "blocks".
Tasks assigned to an account don't queue, and a Health task is "A task" off Stimworld."""

from __future__ import annotations

from datetime import date, datetime, timedelta

from .basics import ACTION_PREFIX

GUESS = 30
DAY_END = 24 * 60
HOME_START = 8 * 60


def _hhmm(m: int) -> str:
    return f"{m // 60:02d}:{m % 60:02d}"


def _minute(hhmm: str) -> int:
    h, m = (int(x) for x in hhmm.split(":")[:2])
    return h * 60 + m


def _clock(m: int) -> str:
    h = m // 60
    return f"{h % 12 or 12}:{m % 60:02d} {'AM' if h < 12 else 'PM'}"


class BlocksPart:
    # ----- what the day holds -----

    def _blocks_memory(self, day: str) -> dict:
        st = self.db.kv_get("blocks") or {}
        return st if st.get("day") == day else {"day": day, "asked": [], "offered": [], "timing": None}

    def _blocks(self, day: str) -> list[dict]:
        rows = self.db.all(
            "SELECT id, title, planned_time, estimate, health FROM items WHERE status = 'open' AND planned_day = ? "
            "AND planned_time IS NOT NULL AND NOT EXISTS (SELECT 1 FROM assigned a WHERE a.end_kind = 'task' AND a.end_id = items.id)", (day,))
        out = [{"id": r["id"], "title": "A task" if r["health"] else r["title"], "start": _minute(r["planned_time"]),
                "length": int(r["estimate"] or GUESS)} for r in rows]
        return sorted(out, key=lambda b: (b["start"], b["id"]))

    def _meetings(self, day: str) -> list[tuple[int, int]]:
        spans = []
        for e in self.agenda.events or []:
            if e.get("all_day") or not e.get("end"):
                continue
            s, z = (datetime.fromisoformat(e[k]).astimezone(self.tz) for k in ("start", "end"))
            if s.date().isoformat() == day:
                spans.append((s.hour * 60 + s.minute, z.hour * 60 + z.minute if z.date() == s.date() else DAY_END))
        return sorted(spans)

    def _is_work(self, item_id: int) -> bool:
        return "work" in (self.work.item(item_id).get("contexts") or [])

    def _workday(self, d: date) -> bool:
        return d.weekday() in (self.work.settings().get("working_days") or [0, 1, 2, 3, 4])

    def _next_workday(self, d: date) -> date:
        d += timedelta(days=1)
        while not self._workday(d):
            d += timedelta(days=1)
        return d

    def _work_hours(self) -> tuple[int, int]:
        s = self.work.settings()
        return _minute(s.get("work_start") or "09:00"), _minute(s.get("work_end") or "17:00")

    def _place(self, b: dict, start: int, day: date, meetings: list[tuple[int, int]]) -> tuple[str, str]:
        """Where a block starting no earlier than `start` goes: past meetings, and to another day if it no longer fits."""
        for ms, me in meetings:
            if start < me and start + b["length"] > ms:
                start = me
        work = self._is_work(b["id"])
        w_start, w_end = self._work_hours()
        if work and self._workday(day) and start + b["length"] > w_end:
            return self._next_workday(day).isoformat(), _hhmm(w_start)
        if start + b["length"] > DAY_END:
            return (day + timedelta(days=1)).isoformat(), _hhmm(HOME_START)
        return day.isoformat(), _hhmm(start)

    def _move(self, item_id: int, day: str, at: str) -> bool:
        row = self.db.one("SELECT planned_day, planned_time FROM items WHERE id = ?", (item_id,))
        if (row["planned_day"], row["planned_time"]) == (day, at):
            return False
        self.work.update_item(item_id, {"planned_day": day, "planned_time": at})
        return True

    def _timing(self) -> int | None:
        state = self.timer.state or {}
        if state.get("status") in ("running", "paused", "waiting"):
            return state.get("item_id") or -1
        return None

    # ----- the minute tick -----

    async def check_blocks(self) -> bool:
        now = self.clock().astimezone(self.tz)
        today, minute = now.date(), now.hour * 60 + now.minute
        day = today.isoformat()
        st = self._blocks_memory(day)
        timing = self._timing()
        changed = await self._settle_ask(st, day, minute, timing)
        w_start, w_end = self._work_hours()
        if timing and timing > 0 and self._is_work(timing) and self._workday(today) and minute >= w_end:
            title = next((b["title"] for b in self._blocks(day) if b["id"] == timing), None) or self.work.item(timing)["title"]
            await self.timer_action("stop")
            self._move(timing, self._next_workday(today).isoformat(), _hhmm(w_start))
            await self.notify(f"Stopped {title}", "Work's over for today. It's first up next work day.", [], "stimworld_block", "pomodoro", timing)
            st["timing"] = None
            self.db.kv_set("blocks", st)
            return True
        if timing and timing == st.get("timing") and self.db.one("SELECT status FROM items WHERE id = ?", (timing,))["status"] == "done":
            await self.timer_action("stop")  # the block's task is finished: its pomodoro ends with it
            timing = None
        blocks, meetings = self._blocks(day), self._meetings(day)
        if timing:
            st["timing"] = timing if timing > 0 else st.get("timing")
            cursor, worked = -(-minute // 5) * 5, self._worked_today()
            for b in blocks:
                if b["id"] == timing or b["id"] in worked or self._placed_late(b, now):  # one you just put on a past time, or worked on today, stays
                    continue
                if b["start"] < cursor:
                    d, at = self._place(b, cursor, today, meetings)
                    changed = self._move(b["id"], d, at) or changed
                    if d == day:
                        cursor = _minute(at) + b["length"]
                else:
                    cursor = max(cursor, b["start"] + b["length"])
            self.db.kv_set("blocks", st)
            return changed
        finished = st.get("timing")
        st["timing"] = None
        carry = minute >= 6 * 60 and not st.get("carried")
        if await self.move_rest(st, earlier=carry):
            changed, blocks = True, self._blocks(day)
        st["carried"] = st.get("carried") or carry
        due = next((b for b in blocks if b["start"] <= minute and b["id"] not in st["asked"]), None)
        if due:
            st["asked"].append(due["id"])
            st["ask"] = {"kind": "ask", "id": due["id"]}
            await self.notify(f"{due['title']} starts now", "Start timing it, or skip it to the end of the day.",
                              [{"action": f"{ACTION_PREFIX}BLOCK_START_{due['id']}", "title": "Start"},
                               {"action": f"{ACTION_PREFIX}BLOCK_SKIP_{due['id']}", "title": "Skip"}], "stimworld_block", "pomodoro", due["id"])
            changed = True
        elif finished and self.db.one("SELECT status FROM items WHERE id = ?", (finished,))["status"] == "done":
            nxt = next((b for b in blocks if b["start"] > minute and b["id"] not in st["offered"]), None)
            if nxt:
                st["offered"].append(nxt["id"])
                st["ask"] = {"kind": "offer", "id": nxt["id"]}
                await self.notify(f"Next: {nxt['title']} at {_clock(nxt['start'])}", "Start it now, or wait for its time.",
                                  [{"action": f"{ACTION_PREFIX}BLOCK_NOW_{nxt['id']}", "title": "Start now"},
                                   {"action": f"{ACTION_PREFIX}BLOCK_WAIT_{nxt['id']}", "title": "Wait"}], "stimworld_block", "pomodoro", nxt["id"])
                changed = True
        self.db.kv_set("blocks", st)
        return changed

    async def _settle_ask(self, st: dict, day: str, minute: int, timing) -> bool:
        """The question is settled once its task is started, finished or moved some other way: it comes off the phone too."""
        ask = st.get("ask")
        if not ask:
            return False
        row = self.db.one("SELECT status, planned_day, planned_time FROM items WHERE id = ?", (ask["id"],))
        moved = not row or row["planned_day"] != day or not row["planned_time"] \
            or (ask["kind"] == "ask" and _minute(row["planned_time"]) > minute)
        if not (not row or row["status"] != "open" or timing == ask["id"] or moved):
            return False
        st["ask"] = None
        self.db.kv_set("blocks", st)
        await self.clear_notification("stimworld_block")
        return True

    async def move_rest_now(self) -> int:
        st = self._blocks_memory(self.clock().astimezone(self.tz).date().isoformat())
        n = await self.move_rest(st, grace=0, earlier=True)
        self.db.kv_set("blocks", st)
        return n

    def block_ask(self) -> dict | None:
        """The question on screen: {kind: ask|offer, id}, while its task is still open and today's."""
        now = self.clock().astimezone(self.tz)
        ask = self._blocks_memory(now.date().isoformat()).get("ask")
        if not ask:
            return None
        row = self.db.one("SELECT status FROM items WHERE id = ?", (ask["id"],))
        return ask if row and row["status"] == "open" else None

    # ----- the answers -----

    async def block_action(self, verb: str) -> bool:
        """Start, Skip, Start now or Wait, from a notification or the screen. False when the verb isn't a block's."""
        for kind in ("START", "SKIP", "NOW", "WAIT"):
            if verb.startswith(f"BLOCK_{kind}_"):
                item_id = int(verb[len(f"BLOCK_{kind}_"):])
                break
        else:
            return False
        if not self.db.one("SELECT 1 FROM items WHERE id = ?", (item_id,)):
            raise LookupError("No such task")
        now = self.clock().astimezone(self.tz)
        today, minute = now.date(), now.hour * 60 + now.minute
        day = today.isoformat()
        st = self._blocks_memory(day)
        if kind in ("START", "NOW"):
            self._move(item_id, day, _hhmm(minute))
            await self.timer_action("start", {"mode": "pomodoro", "item_id": item_id})
            st["timing"] = item_id
            if item_id not in st["asked"]:
                st["asked"].append(item_id)
        elif kind == "SKIP":
            others = [b for b in self._blocks(day) if b["id"] != item_id]
            me = next((b for b in self._blocks(day) if b["id"] == item_id), {"id": item_id, "length": GUESS})
            end = max([b["start"] + b["length"] for b in others] + [-(-minute // 5) * 5])
            d, at = self._place(me, end, today, self._meetings(day))
            self._move(item_id, d, at)
            st["asked"] = [i for i in st["asked"] if i != item_id]  # asked again when its turn comes
        st["ask"] = None
        await self.clear_notification("stimworld_block")
        self.db.kv_set("blocks", st)
        await self.changed("item")
        return True
