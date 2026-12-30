"""Routing (engine)
For: where each notification goes: every browser that has joined (Home Assistant's HTML5 push), and the phone where it's switched on.
Remember: browsers are found in Home Assistant's entity registry (platform html5: a notify and an event entity per browser) and kept
for ten minutes. Until a browser has joined, phones get everything, as before."""

from __future__ import annotations

import time

BROWSERS_KEPT = 600  # seconds


class RouterPart:
    _browsers: list[dict] | None = None
    _browsers_at = 0.0

    async def browsers(self, fresh: bool = False) -> list[dict]:
        """Every browser Home Assistant can push to: its notify entity, its name and its event entity (for answers)."""
        if not fresh and self._browsers is not None and time.monotonic() - self._browsers_at < BROWSERS_KEPT:
            return self._browsers
        found: list[dict] = []
        entries = await self.ha.ws_call({"type": "config/entity_registry/list"}) if hasattr(self.ha, "ws_call") else None
        if entries is not None:
            html5 = [e for e in entries if e.get("platform") == "html5"]
            events = {e.get("device_id"): e["entity_id"] for e in html5 if e["entity_id"].startswith("event.")}
            for e in html5:
                if e["entity_id"].startswith("notify."):
                    name = e.get("name") or e.get("original_name") or e["entity_id"].split(".", 1)[1].replace("_", " ").title()
                    found.append({"entity_id": e["entity_id"], "name": name, "event": events.get(e.get("device_id"))})
            self._browsers, self._browsers_at = sorted(found, key=lambda b: b["name"].lower()), time.monotonic()
        return self._browsers or []
