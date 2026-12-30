"""Focus timer and reminders (engine)
For: the pomodoro timer's actions and events, the timer's tick, and task reminders.
Remember: the timer itself lives in app/timer.py; this part only drives it."""

from __future__ import annotations

from datetime import timedelta
from ..timer import PHASE_NAMES
from ..timer import TimerError
from ..work.basics import ValidationError
from .basics import ACTION_PREFIX, TIMER_EVENT, _iso


class FocusPart:
    async def _timer_events(self, events: list[dict]) -> None:
        view = self.timer.view()
        item = None
        if view.get("item_id"):
            try:
                item = self.work.item(view["item_id"])
            except LookupError:
                item = None
        for ev in events:
            await self.ha.fire_event(TIMER_EVENT, {**ev, "item_title": item["title"] if item else None})
            if ev["type"] == "phase_end":
                if ev["ended"] == "focus":
                    title = "Focus round done"
                    nxt = PHASE_NAMES[ev["next"]].lower()
                    if ev["started"]:
                        mins = self.timer.pomodoro_settings()[ev["next"]]
                        message = f"Time for a {nxt}: {mins} minutes."
                        actions = [{"action": f"{ACTION_PREFIX}SKIP", "title": "Skip break"},
                                   {"action": f"{ACTION_PREFIX}STOP", "title": "Stop"}]
                    else:
                        message = f"Start your {nxt} when you're ready."
                        actions = [{"action": f"{ACTION_PREFIX}START_NEXT", "title": "Start break"},
                                   {"action": f"{ACTION_PREFIX}STOP", "title": "Stop"}]
                else:
                    title = "Break's over"
                    message = (f"Back to {item['title']}." if item else "Back to it.") if ev["started"] \
                        else f"The next focus round waits until {ev['held_for']} ends." if ev.get("held_for") \
                        else "Start the next focus round when you're ready."
                    actions = ([{"action": f"{ACTION_PREFIX}STOP", "title": "Stop"}] if ev["started"] else
                               [{"action": f"{ACTION_PREFIX}START_FOCUS", "title": "Start focus"},
                                {"action": f"{ACTION_PREFIX}STOP", "title": "Stop"}])
                if not ev.get("skipped"):
                    await self.notify(title, message, actions, "stimworld_timer", "pomodoro", item["id"] if item else None)
            elif ev["type"] == "long_running":
                await self.notify("Timer still running",
                                  f"It's been going {ev['hours']:g} hours. Still on it?",
                                  [{"action": f"{ACTION_PREFIX}STOP", "title": "Stop it"}],
                                  "stimworld_timer", "pomodoro")

    async def check_reminders(self) -> bool:
        now = _iso(self.clock())
        due = self.db.all("SELECT id, title FROM items WHERE status = 'open' AND remind_at IS NOT NULL "
                          "AND remind_at <= ? AND reminded_at IS NULL", (now,))
        for row in due:
            self.db.run("UPDATE items SET reminded_at = ? WHERE id = ?", (now, row["id"]))
            self.work.log("reminded", row["id"])
            await self.notify("Reminder", row["title"],
                              [{"action": f"{ACTION_PREFIX}DONE_{row['id']}", "title": "Done"},
                               {"action": f"{ACTION_PREFIX}SNOOZE_{row['id']}", "title": "In an hour"}],
                              f"stimworld_item_{row['id']}", "reminders", row["id"])
        return bool(due)

    async def timer_action(self, action: str, data: dict | None = None) -> dict:
        data = data or {}
        if action == "start":
            item_id = data.get("item_id")
            if item_id is not None:
                self.work.item(int(item_id))  # must exist
            ctx = self.context_info()["context"]
            before = (self.timer.state or {}).get("item_id")
            switching = before is not None and item_id is not None and int(before) != int(item_id)
            if switching:
                self._off_schedule(int(before))  # switching tasks: the first one's time comes off, what was worked on it stays
            events = self.timer.start(data.get("mode") or "pomodoro", int(item_id) if item_id is not None else None,
                                      data.get("intent"), ctx)
            self._skip_meeting_now()
            note = self._focus_on_start(int(item_id)) if item_id is not None else None
            if switching:
                self.refocus(int(before))  # then back into the next free gap, after the new one
        elif action == "pause":
            events = self._and_off(self.timer.pause)
        elif action == "resume":
            events = self._and_back(self.timer.resume)
        elif action == "stop":
            events = self._and_off(self.timer.stop, again=True)
        elif action == "skip":
            events = self.timer.skip()
        elif action == "next":
            events = self.timer.start_next()
        elif action == "toggle":
            state = self.timer.state
            if not state:
                events = self.timer.start("pomodoro", None, None, self.context_info()["context"])
                self._skip_meeting_now()
            elif state["status"] == "running":
                events = self._and_off(self.timer.pause)
            elif state["status"] == "paused":
                events = self._and_back(self.timer.resume)
            else:
                events = self.timer.start_next()
        else:
            raise TimerError("Unknown timer action")
        await self._timer_events(events)
        await self.changed("timer")
        return {**self.timer.view(), **({"note": note} if action == "start" and note else {})}

    def _focus_on_start(self, item_id: int) -> str | None:
        """Timing a task puts it in today's Focus and on today's schedule from now (to the 5 minutes). A full Focus only says so."""
        now = self.clock().astimezone(self.tz)
        at = now.replace(minute=now.minute - now.minute % 5)
        self.work.update_item(item_id, {"planned_day": now.date().isoformat(), "planned_time": at.strftime("%H:%M")})
        try:
            self.work.set_markers(item_id, {"focus": True})
        except ValidationError:
            return f"Focus is full, so {self.work.item(item_id)['title']} is on today's schedule but not in Focus."
        return None

    def _off_schedule(self, item_id: int) -> None:
        """Stopped or paused before it's done: its time comes off (what was worked stays, from the timer's entries), and it stays in Focus."""
        row = self.db.one("SELECT status, planned_time FROM items WHERE id = ?", (item_id,))
        if row and row["status"] == "open" and row["planned_time"]:
            self.work.update_item(item_id, {"planned_time": None})

    def _and_off(self, action, again: bool = False) -> list[dict]:
        """Pause or stop: the task's time comes off. Stopped (`again`), a Focus task goes back into the next free gap."""
        item_id = (self.timer.state or {}).get("item_id")
        events = action()
        if item_id is not None:
            self._off_schedule(int(item_id))
            if again:
                self.refocus(int(item_id))
        return events

    def _and_back(self, action) -> list[dict]:
        events = action()
        item_id = (self.timer.state or {}).get("item_id")
        if item_id is not None and self.db.one("SELECT 1 FROM items WHERE id = ? AND status = 'open'", (item_id,)):
            self._focus_on_start(int(item_id))
        return events

    async def tick(self) -> None:
        events = self.timer.tick()
        changed = bool(events)
        if events:
            await self._timer_events(events)
        changed = await self.check_reminders() or changed
        changed = await self.check_meeting_asks() or changed
        changed = await self.check_meeting_pause() or changed
        changed = self.roll_focus() or changed
        changed = await self.check_blocks() or changed
        if changed:
            await self.changed("tick")
        else:
            await self._check_context()

    def remind_time(self, minutes: float) -> str:
        """In this many minutes, but never overnight: a reminder due 10 pm to 7 am waits until 7:30 am."""
        at = self.clock().astimezone(self.tz) + timedelta(minutes=max(float(minutes), 0))
        if at.hour >= 22:
            at = (at + timedelta(days=1)).replace(hour=7, minute=30, second=0, microsecond=0)
        elif at.hour < 7:
            at = at.replace(hour=7, minute=30, second=0, microsecond=0)
        return _iso(at)
