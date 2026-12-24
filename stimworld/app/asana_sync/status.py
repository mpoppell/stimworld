"""Status (asana_sync)
For: connecting to Asana, the saved settings, and the sync status the screens show.
Remember: _set_status merges into the saved status; it never replaces it."""

from __future__ import annotations

from ..asana import AsanaClient
from .config import STATUS_KEY, merged_config


class StatusPart:
    async def connect(self, client: AsanaClient | None, source: str | None) -> None:
        """Use a new client (or none). The feed is kept: it's only your own tasks' metadata."""
        old = self.client
        self.client, self.token_source = client, source
        if old and old is not client:
            await old.close()

    def config(self) -> dict:
        return merged_config(self.work.settings().get("asana"))

    def status(self) -> dict:
        st = {"configured": bool(self.client), "token_source": self.token_source, "enabled": self.config()["enabled"],
              **(self.db.kv_get(STATUS_KEY, {}) or {})}
        st["cached"] = self.db.one("SELECT COUNT(*) AS n FROM asana_tasks WHERE completed = 0")["n"]
        return st

    def _set_status(self, **fields) -> None:
        st = self.db.kv_get(STATUS_KEY, {}) or {}
        st.update(fields)
        self.db.kv_set(STATUS_KEY, st)
