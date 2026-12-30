"""Pausing for meetings (engine)
For: pausing a pomodoro's focus round when a Work meeting starts, holding back the next one, and asking to go on once it's over.
Remember: it never starts anything by itself; going on by hand during a meeting means that meeting is left alone."""

from __future__ import annotations

from datetime import datetime
from ..agenda import meeting_on
from .basics import ACTION_PREFIX


class PausingPart:
    def meeting_now(self, at: datetime | None = None) -> dict | None:
        """The Work meeting that should pause the pomodoro at this time, if any (and if that's switched on)."""
        if not self.timer.pomodoro_settings()["pause_for_meetings"]:
            return None
        found = meeting_on(self.agenda.events or [], at or self.clock())
        skipped = (self.timer.state or {}).get("meetings_skipped") or []
        return found if found and found["id"] not in skipped else None

    def _skip_meeting_now(self) -> None:
        """A pomodoro started during a meeting carries on through it."""
        found = meeting_on(self.agenda.events or [], self.clock())
        if found:
            self.timer.skip_meeting(found["id"])

    async def check_meeting_pause(self) -> bool:
        state = self.timer.state
        if not state or state.get("mode") != "pomodoro":
            return False
        mark = state.get("meeting")
        if mark and mark.get("status") == "on":
            on = meeting_on(self.agenda.events or [], self.clock())
            if on:
                if on["id"] != mark["id"]:
                    self.timer.next_meeting(on)  # straight into the next one
                    return True
                return False
            events = self.timer.meeting_over()
            item = self._timer_item()
            ask = f"Back to {item['title']}?" if item else "Back to it?"
            if mark.get("held"):
                ask = "Start the next focus round?"
            await self.ha.fire_event("stimworld_timer", {**events[0], "item_title": item["title"] if item else None})
            await self.notify(f"{mark['title']} is over", ask,
                              [{"action": f"{ACTION_PREFIX}RESUME", "title": "Go on"},
                               {"action": f"{ACTION_PREFIX}STOP", "title": "Stop"}], "stimworld_timer", "pomodoro", item["id"] if item else None)
            return True
        if state.get("status") != "running" or state.get("phase") != "focus":
            return False
        found = self.meeting_now()
        if not found:
            return False
        events = self.timer.pause_for_meeting(found)
        await self.ha.fire_event("stimworld_timer", events[0])
        await self.notify(f"Paused for {found['title']}", "Your focus round waits until the meeting ends.",
                          [{"action": f"{ACTION_PREFIX}RESUME", "title": "Keep going"},
                           {"action": f"{ACTION_PREFIX}STOP", "title": "Stop"}], "stimworld_timer", "pomodoro")
        return True

    def _timer_item(self) -> dict | None:
        item_id = (self.timer.state or {}).get("item_id")
        if not item_id:
            return None
        try:
            return self.work.item(item_id)
        except LookupError:
            return None
