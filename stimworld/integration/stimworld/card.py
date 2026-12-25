"""Stimworld's dashboard cards: Health, and Outdoors (moved from Wellbeing).

The Health card shows only to the accounts Stimworld allows.

Home Assistant shows every entity to every account, so Health has no entities. The card asks
this view instead; Home Assistant has already checked who's signed in, and the app decides what
that account may see (only Everything accounts get anything; everyone else gets an empty card).
"""

from __future__ import annotations

import logging
from pathlib import Path

from aiohttp import web

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import HomeAssistantView, StaticPathConfig
from homeassistant.components.lovelace.const import LOVELACE_DATA
from homeassistant.core import HomeAssistant

from .api import StimworldError
from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)
HERE = Path(__file__).parent
HEALTH_CARD_URL = "/stimworld_static/stimworld-health-card.js"
OUTDOORS_CARD_URL = "/stimworld_static/stimworld-outdoors-card.js"
CARDS = {HEALTH_CARD_URL: "stimworld-health-card.js", OUTDOORS_CARD_URL: "stimworld-outdoors-card.js"}


class HealthCardView(HomeAssistantView):
    url = "/api/stimworld/health_card"
    name = "api:stimworld:health_card"
    requires_auth = True

    async def get(self, request: web.Request) -> web.Response:
        hass: HomeAssistant = request.app["hass"]
        user = request.get("hass_user")
        entries = hass.config_entries.async_loaded_entries(DOMAIN)
        if not user or not entries:
            return self.json({"allowed": False})
        try:
            return self.json(await entries[0].runtime_data.api.health_card(user.id))
        except StimworldError as err:
            return self.json({"allowed": False, "error": str(err)}, status_code=502)


class HealthCardLogView(HomeAssistantView):
    """The card's Log button: logs the next dose for whoever is signed in, if Stimworld allows them."""
    url = "/api/stimworld/health_card/log"
    name = "api:stimworld:health_card:log"
    requires_auth = True

    async def post(self, request: web.Request) -> web.Response:
        hass: HomeAssistant = request.app["hass"]
        user = request.get("hass_user")
        entries = hass.config_entries.async_loaded_entries(DOMAIN)
        if not user or not entries:
            return self.json({"allowed": False})
        try:
            return self.json(await entries[0].runtime_data.api.health_log(user.id))
        except StimworldError as err:
            return self.json({"allowed": True, "error": str(err)}, status_code=409)


async def setup_card(hass: HomeAssistant, version: str) -> None:
    hass.http.register_view(HealthCardView())
    hass.http.register_view(HealthCardLogView())
    await hass.http.async_register_static_paths(
        [StaticPathConfig(url, str(HERE / "frontend" / name), False) for url, name in CARDS.items()])
    if not await _add_dashboard_resources(hass, version):
        for url in CARDS:
            add_extra_js_url(hass, f"{url}?v={version}")


async def _add_dashboard_resources(hass: HomeAssistant, version: str) -> bool:
    """Add the cards as dashboard resources, which the phone apps load too, one per card on this version.
    False when resources are kept in YAML."""
    lovelace = hass.data.get(LOVELACE_DATA)
    resources = lovelace.get("resources") if isinstance(lovelace, dict) else getattr(lovelace, "resources", None)
    if resources is None or not hasattr(resources, "async_create_item"):
        return False
    try:
        if not resources.loaded:
            await resources.async_load()
            resources.loaded = True
        for url in CARDS:
            wanted = f"{url}?v={version}"
            ours = [i for i in resources.async_items() if str(i.get("url", "")).split("?")[0] == url]
            if not ours:
                await resources.async_create_item({"res_type": "module", "url": wanted})
            elif ours[0].get("url") != wanted:
                await resources.async_update_item(ours[0]["id"], {"res_type": "module", "url": wanted})
            for extra in ours[1:]:
                await resources.async_delete_item(extra["id"])
    except Exception:  # noqa: BLE001 - never let the card stop the integration loading
        _LOGGER.warning("Couldn't add Stimworld's cards as dashboard resources; loading them another way", exc_info=True)
        return False
    return True
