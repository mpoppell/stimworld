"""Talks to the Stimworld app over Home Assistant's internal network."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import aiohttp
from urllib.parse import quote

from .const import ADDON_FILE


class StimworldError(Exception):
    """The app couldn't be reached or said no."""


def read_connection(folder: Path) -> dict[str, str] | None:
    """The address and key the app wrote next to this integration."""
    try:
        data = json.loads((folder / ADDON_FILE).read_text())
    except (OSError, ValueError):
        return None
    if isinstance(data, dict) and data.get("url") and data.get("token"):
        return {"url": str(data["url"]).rstrip("/"), "token": str(data["token"])}
    return None


class StimworldApi:
    def __init__(self, session: aiohttp.ClientSession, url: str, token: str) -> None:
        self._session = session
        self._url = url.rstrip("/")
        self._token = token

    async def _request(self, method: str, path: str, body: dict | None = None) -> Any:
        try:
            async with self._session.request(
                method, f"{self._url}/api/integration/{path}", json=body,
                headers={"Authorization": f"Bearer {self._token}"}, timeout=aiohttp.ClientTimeout(total=15),
            ) as resp:
                data = await resp.json(content_type=None)
                if resp.status >= 400:
                    detail = data.get("detail") if isinstance(data, dict) else None
                    raise StimworldError(detail or f"The Stimworld app said {resp.status}")
                return data
        except (aiohttp.ClientError, TimeoutError, ValueError) as err:
            raise StimworldError(f"Can't reach the Stimworld app: {err}") from err

    async def overview(self) -> dict:
        return await self._request("GET", "overview")

    async def set_context(self, context: str) -> dict:
        return await self._request("POST", "context", {"context": context})

    async def add(self, title: str, **fields: Any) -> dict:
        return await self._request("POST", "add", {"title": title, **{k: v for k, v in fields.items() if v is not None}})

    async def complete(self, key: str) -> dict:
        return await self._request("POST", "complete", {"key": key})

    async def item(self, item_id: int, action: str, **fields: Any) -> dict:
        return await self._request("POST", "item", {"id": item_id, "action": action, **fields})

    async def import_email(self, emails: list[dict], source: str = "outlook") -> dict:
        return await self._request("POST", "email", {"source": source, "emails": emails})

    async def timer(self, action: str, **fields: Any) -> dict:
        return await self._request("POST", "timer", {"action": action, **{k: v for k, v in fields.items() if v is not None}})

    async def health_card(self, user_id: str) -> dict:
        """What the Health card shows for this Home Assistant account; {"allowed": false} for anyone else."""
        return await self._request("GET", f"health/card?user_id={quote(user_id)}")

    async def health_log(self, user_id: str, medicine: str | None = None) -> dict:
        """Log the next dose, or the named medicine, for this Home Assistant account; {"allowed": false} for others."""
        return await self._request("POST", "health/log", {"user_id": user_id, **({"medicine": medicine} if medicine else {})})

    async def health_next(self, user_id: str) -> dict:
        return await self._request("GET", f"health/next?user_id={quote(user_id)}")

    async def voice(self, what: str, body: dict | None = None) -> dict:
        """A task command from Assist: what's next and list are read, the rest change tasks. Returns {"speech": ...}."""
        if what in ("next", "list"):
            query = "&".join(f"{k}={quote(str(v))}" for k, v in (body or {}).items())
            return await self._request("GET", f"voice/{what}{'?' + query if query else ''}")
        return await self._request("POST", f"voice/{what}", body or {})

    # ----- the Awake switch (once Wellbeing is switched off) -----

    async def health_people(self) -> dict:
        return await self._request("GET", "health/people")

    async def health_wake(self, user_id: str, at: str | None = None, source: str | None = None) -> dict:
        return await self._request("POST", "health/wake", {"user_id": user_id, "at": at, "source": source})

    async def health_asleep(self, user_id: str, at: str | None = None) -> dict:
        return await self._request("POST", "health/asleep", {"user_id": user_id, "at": at})

    async def health_wake_source(self, user_id: str, entity_id: str | None) -> dict:
        return await self._request("POST", "health/wake_source", {"user_id": user_id, "entity_id": entity_id})
