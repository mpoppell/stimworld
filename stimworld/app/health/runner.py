"""Reminders (health)
For: once Stimworld has the health log, planning and sending the reminders and hearing the phone's answers, with Wellbeing's own engine over health.db.
Remember: nothing Health reaches Home Assistant except the reminders themselves (phone notifications and
announcements): no events, and no to-do lists; refills and scripts become Health tasks instead (tasks.py)."""

from __future__ import annotations

from pathlib import Path
from zoneinfo import ZoneInfo

from .wellbeing.db import Database
from .wellbeing.engine import Engine


class HaForHealth:
    """Stimworld's Home Assistant connection, with only what reminders may use."""

    def __init__(self, ha) -> None:
        self.ha = ha

    async def call_service(self, domain: str, service: str, data: dict) -> bool:
        if domain in ("todo", "persistent_notification"):
            return False  # every account sees these
        return await self.ha.call_service(domain, service, data)

    async def get_states(self) -> list[dict]:
        return await self.ha.get_states()

    async def get_history(self, entity_id: str, start: str, end: str, attributes: bool = False) -> list[dict]:
        return await self.ha.get_history(entity_id, start, end, attributes)

    async def fire_event(self, event_type: str, data: dict) -> bool:
        return False  # Wellbeing's event names the medicine, and only its own integration listened


class HealthEngine(Engine):
    """Wellbeing's engine, without its Home Assistant to-do lists, and sending to browsers too."""

    browsers: set[str] = set()  # the browsers' notify entities, told by Stimworld (engine/health) on each check

    async def _send_to(self, target: str, payload: dict, clearing: bool):
        """A browser gets the dose with its buttons, like a phone, in Stimworld's look; clearing takes it off."""
        if target not in self.browsers:
            return await super()._send_to(target, payload, clearing)
        data = payload.get("data") or {}
        tag = data.get("tag")
        if clearing:
            return await self.ha.call_service("html5", "dismiss_message", {"entity_id": target, "tag": tag}) if tag else None
        return await self.ha.call_service("html5", "send_message", {
            "entity_id": target, "title": payload.get("title"), "message": payload.get("message", ""),
            **({"tag": tag} if tag else {}), "actions": data.get("actions") or [], "urgency": "high",
            **({"require_interaction": True} if data.get("actions") else {}),
            "icon": "/local/stimworld/icon.png", "badge": "/local/stimworld/badge.png",
            **({"data": {"url": self.panel_path}} if self.panel_path else {})})

    def _supply_todos(self, conn, now, out, seen=None) -> None:
        pass

    def _dose_todos(self, conn, now, out, seen=None) -> None:
        pass

    async def _read_dose_lists(self) -> dict:
        return {}


class HealthRunner:
    def __init__(self, path: Path, ha, tz: ZoneInfo, panel_path: str | None, clock) -> None:
        link = f"{panel_path}#/health" if panel_path else None
        self.engine = HealthEngine(Database(Path(path)), HaForHealth(ha), tz, panel_path=link, clock=clock)
        self.engine.db.migrate()

    async def tick(self) -> None:
        await self.engine.tick()

    async def handle_event(self, event_type: str, data: dict) -> None:
        await self.engine.handle_event(event_type, data)
