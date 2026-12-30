"""Health (engine)
For: what the Health pages show; until taking over, keeping the copy fresh and checking Stimworld plans the same doses; after, running the reminders.
Remember: health() is for Everything accounts only; access/viewer.py adds it to their state and no one else's."""

from __future__ import annotations

from ..health.runner import HealthRunner
from ..health.tasks import close_health_tasks, sync_health_tasks
from ..health.names import medicine_names
from ..health.view import health_view
from .basics import log

HEALTH_SECONDS = 600  # copy Wellbeing's data again this often
REMINDER_SECONDS = 15  # how often reminders are checked, as in Wellbeing
HEALTH_ACTIONS = "WBT_"  # the phone's answers to Health reminders, named as Wellbeing named them


class HealthPart:
    health_runner: HealthRunner | None = None
    _health_ticked: float = 0.0

    def _owns_health(self) -> bool:
        owner = getattr(self, "health_owner", None)
        return bool(owner and owner.stimworld)

    def _sync_runner(self) -> None:
        if self._owns_health() and self.health_runner is None:
            self.health_runner = HealthRunner(self.health_copy.path, self.ha, self.tz, self.panel_path, self.clock)
        elif not self._owns_health():
            self.health_runner = None

    async def health_tick(self) -> None:
        """Reminders, once Stimworld has the health log. Started from the owner file, so a restart carries on."""
        self._sync_runner()
        if self.health_runner:
            self.health_runner.engine.tz = self.tz
            await self._health_browsers()
            await self.health_runner.tick()
            if sync_health_tasks(self.work, self.db, self.health_runner.engine):
                await self.changed("items")

    async def _health_browsers(self) -> None:
        """Tell Health which devices are browsers. A browser seen for the first time is added once to the devices of each
        person whose reminders already go to a phone, since medicine goes to both; taking it off again stays off."""
        found = [b["entity_id"] for b in await self.browsers()]
        health = self.health_runner.engine
        health.browsers = set(found)
        added = list(self.db.kv_get("health_browsers_added", []) or [])
        new = [e for e in found if e not in added]
        if not new:
            return
        with health.db.connect() as conn:
            people = [r["user_id"] for r in conn.execute("SELECT user_id FROM person_settings")]
        for user_id in people:
            devices = health.get_person(user_id)["devices"]
            if any(d.startswith("mobile_app_") for d in devices):
                health.save_person(user_id, {"devices": devices + [e for e in new if e not in devices]})
        self.db.kv_set("health_browsers_added", added + new)

    async def health_event(self, event_type: str, data: dict) -> None:
        if not self.health_runner:
            return
        if event_type == "mobile_app_notification_action" and not str(data.get("action") or "").startswith(HEALTH_ACTIONS):
            return
        await self.health_runner.handle_event(event_type, data)

    def medicine_names(self) -> dict[int, str]:
        copy = getattr(self, "health_copy", None)
        return medicine_names(copy.path) if copy else {}

    def health(self) -> dict | None:
        copy = getattr(self, "health_copy", None)
        return health_view(copy.path, self.tz, self.clock(), "stimworld" if self._owns_health() else "wellbeing") if copy else None

    async def refresh_health(self) -> None:
        copy = getattr(self, "health_copy", None)
        if copy and await copy.refresh():
            self.compare_health()
            await self.changed("health")

    async def health_owner_changed(self) -> None:
        """Taken over or handed back: Stimworld's own reminders start or stop, and the screens are told."""
        self._sync_runner()
        if not self._owns_health():
            close_health_tasks(self.work, self.db)
        await self.changed("health")

    def compare_health(self) -> None:
        compare = getattr(self, "health_compare", None)
        if not compare:
            return
        compare.tz = self.tz  # Home Assistant's time zone is only known once it's running
        try:
            compare.run()
        except Exception:  # a failed comparison never stops the copy being used
            log.exception("Comparing Stimworld's doses with Wellbeing's failed")
