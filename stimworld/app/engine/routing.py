"""Routing (engine)
For: where each notification goes: every browser that has joined (Home Assistant's HTML5 push), and the phone where it's switched on.
Remember: browsers are found in Home Assistant's entity registry (platform html5: a notify and an event entity per browser) and kept
for ten minutes. Until a browser has joined, phones get everything, as before."""

from __future__ import annotations

import logging
import shutil
import time
from pathlib import Path

log = logging.getLogger(__name__)

BROWSERS_KEPT = 600  # seconds


class RouterPart:
    _browsers: list[dict] | None = None
    _browsers_at = 0.0
    public_url: str | None = None  # Home Assistant's own address, for the icon; None: relative to it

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

    def _wants_phone(self, item_id: int | None) -> bool:
        """Once a browser has joined, the phone gets a notification only where it's switched on: the task, its main stream,
        its side (Home or Work), or, for no task or one on both sides, the current mode."""
        on = self.work.settings().get("phone_for") or {}
        mode = self.context_info()["context"]
        by_mode = bool(on.get("home") or on.get("work")) if mode == "both" else bool(on.get(mode))  # Both: either side
        if item_id is None:
            return by_mode
        try:
            item = self.work.item(item_id)
        except LookupError:
            return by_mode
        if item.get("phone") or (item.get("primary_stream_id") in (on.get("streams") or [])):
            return True
        sides = item.get("contexts") or []
        return bool(on.get(sides[0])) if len(sides) == 1 else by_mode

    async def recipients(self, item_id: int | None, everywhere: bool = False) -> tuple[list[str], list[str]]:
        """The browsers that are on, and the phones that should get it (all of them for a test)."""
        browsers, phones, _left_out = await self._split(item_id, everywhere)
        return browsers, phones

    async def _split(self, item_id: int | None, everywhere: bool = False) -> tuple[list[str], list[str], list[str]]:
        """Browsers that are on, phones that get it, and phones left out by the phone rule."""
        settings = self.work.settings()
        off = set(settings.get("notify_browsers_off") or [])
        browsers = [b["entity_id"] for b in await self.browsers() if b["entity_id"] not in off]
        phones = list(settings.get("notify_targets") or [])
        if browsers and not everywhere and not self._wants_phone(item_id):
            return browsers, [], phones
        return browsers, phones, []

    def _look(self, item_id: int | None, title: str, message: str) -> tuple[str, str, str]:
        """Stimworld's title, the words (a Health task is "A task" everywhere), and the colour of the task's side."""
        colour = COLOURS["both"]
        if item_id is not None:
            try:
                item = self.work.item(item_id)
            except LookupError:
                item = None
            if item:
                if item.get("health") and item.get("title"):
                    title, message = title.replace(item["title"], "A task"), message.replace(item["title"], "A task")
                sides = item.get("contexts") or []
                colour = COLOURS.get(sides[0] if len(sides) == 1 else "both", colour)
        return f"Stimworld · {title}", message, colour

    async def route(self, title: str, message: str, actions: list[dict], tag: str, item_id: int | None = None,
                    everywhere: bool = False) -> None:
        browsers, phones, left_out = await self._split(item_id, everywhere)
        title, message, colour = self._look(item_id, title, message)
        local = (self.public_url or "").rstrip("/") + "/local/stimworld"
        reached = False
        for entity in browsers:
            data = {"entity_id": entity, "title": title, "message": message, "tag": tag, "actions": actions, "urgency": "high",
                    "icon": f"{local}/icon.png", "badge": f"{local}/badge.png", **({"require_interaction": True} if actions else {}),
                    **({"data": {"url": self.panel_path}} if self.panel_path else {})}
            if await _quietly(self.ha.call_service("html5", "send_message", data)):
                reached = True
            else:
                log.info("Home Assistant didn't send to %s", entity)
        if left_out and not reached:  # no browser took it: never let a notification reach nobody
            log.warning("No browser took '%s', so it goes to the phone", title)
            phones, left_out = left_out, []
        for target in left_out:  # an older question with this tag may still be on the phone: it no longer stands
            service = target.split(".", 1)[1] if target.startswith("notify.") else target
            await _quietly(self.ha.call_service("notify", service, {"message": "clear_notification", "data": {"tag": tag}}))
        for target in phones:
            service = target.split(".", 1)[1] if target.startswith("notify.") else target
            data = {"tag": tag, "channel": "Stimworld", "group": "stimworld", "importance": "high", "actions": actions,
                    "notification_icon": PHONE_ICON, "color": colour, "push": {"interruption-level": "time-sensitive"}}
            if self.panel_path:
                data["clickAction"] = self.panel_path
                data["url"] = self.panel_path
            await _quietly(self.ha.call_service("notify", service, {"title": title, "message": message, "data": data}))
        sent = self.__dict__.setdefault("_sent_tags", {})
        for a in actions:
            sent[a.get("action", "")] = tag  # so an answer without a tag can still be taken back everywhere

    async def take_back(self, tag: str) -> None:
        """Take a notification off every browser and phone (answered, or no longer true)."""
        for b in await self.browsers():
            await _quietly(self.ha.call_service("html5", "dismiss_message", {"entity_id": b["entity_id"], "tag": tag}))
        for target in self.work.settings().get("notify_targets") or []:
            service = target.split(".", 1)[1] if target.startswith("notify.") else target
            await _quietly(self.ha.call_service("notify", service, {"message": "clear_notification", "data": {"tag": tag}}))

    async def put_icons(self, ha_config: Path | None) -> None:
        """Stimworld's icon and badge, where Home Assistant serves them to browsers without a sign-in (/local/stimworld/)."""
        if not ha_config:
            return
        try:
            to = Path(ha_config) / "www" / "stimworld"
            to.mkdir(parents=True, exist_ok=True)
            for name in ("icon.png", "badge.png"):
                shutil.copyfile(ICON_DIR / name, to / name)
        except OSError as err:
            log.info("Couldn't put Stimworld's notification icon in Home Assistant's www folder: %s", err)


ICON_DIR = Path(__file__).resolve().parent.parent / "static" / "notify"
PHONE_ICON = "mdi:checkbox-marked-circle-outline"  # Stimworld's to-do lists' icon in Home Assistant
COLOURS = {"home": "#a8612a", "work": "#1d5b6e", "both": "#4f6358"}  # app/state/scheme.ts SEEDS: timber, ink teal, eucalyptus


async def _quietly(call) -> bool:
    try:
        return await call is not False
    except Exception as err:  # noqa: BLE001 - one target failing never stops the others
        log.info("A notification couldn't be sent: %s", err)
        return False
