"""One copy of Stimworld's overview, refreshed every 30 seconds and whenever the app says
something changed."""

from __future__ import annotations

import logging
from datetime import timedelta

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .api import StimworldApi, StimworldError
from .const import DOMAIN, SCAN_INTERVAL_SECONDS

_LOGGER = logging.getLogger(__name__)


class StimworldCoordinator(DataUpdateCoordinator[dict]):
    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, api: StimworldApi) -> None:
        super().__init__(hass, _LOGGER, config_entry=entry, name=DOMAIN,
                         update_interval=timedelta(seconds=SCAN_INTERVAL_SECONDS))
        self.api = api

    async def _async_update_data(self) -> dict:
        try:
            return await self.api.overview()
        except StimworldError as err:
            raise UpdateFailed(str(err)) from err

    def take(self, overview: dict) -> None:
        """Use the fresh copy the app sends back after a change, without waiting for the next poll."""
        data = {k: v for k, v in overview.items() if k != "item"}
        self.async_set_updated_data(data)
