"""Health (engine)
For: what the Health pages show, keeping the copy of Wellbeing's data fresh while both run, and checking after each copy that Stimworld plans the same doses.
Remember: health() is for Everything accounts only; access/viewer.py adds it to their state and no one else's."""

from __future__ import annotations

from ..health.view import health_view
from .basics import log

HEALTH_SECONDS = 600  # copy Wellbeing's data again this often


class HealthPart:
    def health(self) -> dict | None:
        copy = getattr(self, "health_copy", None)
        return health_view(copy.path, self.tz, self.clock()) if copy else None

    async def refresh_health(self) -> None:
        copy = getattr(self, "health_copy", None)
        if copy and await copy.refresh():
            self.compare_health()
            await self.changed("health")

    async def health_owner_changed(self) -> None:
        """Taken over or handed back: Stimworld's own reminders start or stop, and the screens are told."""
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
