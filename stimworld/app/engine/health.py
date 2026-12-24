"""Health (engine)
For: what the Health pages show, and keeping the copy of Wellbeing's data fresh while both run.
Remember: health() is for Everything accounts only; access/viewer.py adds it to their state and no one else's."""

from __future__ import annotations

from ..health.view import health_view

HEALTH_SECONDS = 600  # copy Wellbeing's data again this often


class HealthPart:
    def health(self) -> dict | None:
        copy = getattr(self, "health_copy", None)
        return health_view(copy.path, self.tz, self.clock()) if copy else None

    async def refresh_health(self) -> None:
        copy = getattr(self, "health_copy", None)
        if copy and await copy.refresh():
            await self.changed("health")
