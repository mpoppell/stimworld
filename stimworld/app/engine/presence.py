"""Home, work or both (engine)
For: which context you're in: presence, public holidays, and a context you set by hand.
Remember: a context set by hand lasts until the next working-hours change."""

from __future__ import annotations

from datetime import datetime
from datetime import timedelta
from ..context import LABELS
from ..context import auto_context
from ..context import effective
from ..context import in_working_hours
from ..context import where
from .basics import CONTEXT_EVENT, OVERRIDE_KEY, _covers_day, _iso, log


class PresencePart:
    def holiday_today(self) -> bool:
        return self.holidays.get(self.clock().date().isoformat(), False)

    def context_info(self) -> dict:
        settings = self.work.settings()
        now = self.clock()
        holiday = self.holiday_today()
        auto = auto_context(now, settings, self.presence, holiday)
        override = self.db.kv_get(OVERRIDE_KEY)
        decision, keep, manual = effective(auto, override)
        if override and keep is None:
            self.db.kv_set(OVERRIDE_KEY, None)  # auto has moved on since the choice was made
        return {
            "context": decision.context, "label": LABELS[decision.context], "manual": manual,
            "reason": decision.reason, "auto": auto.context, "auto_reason": auto.reason,
            "where": where(self.presence, settings), "presence": self.presence,
            "holiday": holiday, "working_hours": in_working_hours(now, settings, holiday),
        }

    async def set_context(self, choice: str) -> dict:
        choice = (choice or "").lower()
        if choice == "auto":
            self.db.kv_set(OVERRIDE_KEY, None)
        elif choice in LABELS:
            auto = self.context_info()["auto"]
            self.db.kv_set(OVERRIDE_KEY, {"context": choice, "auto_when_set": auto, "at": _iso(self.clock())})
        else:
            raise ValueError("Choose Auto, Home, Work or Both")
        self.work.log("context", None, {"choice": choice})
        await self.changed("context")
        return self.context_info()

    async def _check_context(self) -> None:
        info = self.context_info()
        if info["context"] != self.last_context:
            previous, self.last_context = self.last_context, info["context"]
            if previous is not None:
                log.info("Context is now %s (%s)", info["label"], info["reason"])
                await self.ha.fire_event(CONTEXT_EVENT, {"context": info["context"], "from": previous,
                                                         "reason": info["reason"], "manual": info["manual"]})
                for q in list(self._listeners):
                    if not q.full():
                        q.put_nowait(self.version)

    async def refresh_presence(self) -> None:
        entity = self.work.settings().get("presence_entity")
        if entity:
            state = await self.ha.get_state(entity)
            if state is not None:
                self.presence = state.get("state")

    async def refresh_holiday(self) -> None:
        cal = self.work.settings().get("holiday_calendar")
        today = self.clock().date()
        key = today.isoformat()
        if not cal or key in self.holidays:
            return
        start = datetime.combine(today, datetime.min.time(), self.tz)
        events = await self.ha.calendar_events(cal, _iso(start), _iso(start + timedelta(days=1)))
        if events is None:
            return  # try again next time
        self.holidays = {key: any(_covers_day(e, key) for e in events)}
