"""Show Home, Work or Both: auto, or chosen by hand until auto next changes."""

from __future__ import annotations

from homeassistant.components.select import SelectEntity
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import StimworldConfigEntry
from .api import StimworldError
from .const import CONTEXT_OPTIONS
from .entity import StimworldEntity


async def async_setup_entry(hass: HomeAssistant, entry: StimworldConfigEntry,
                            async_add_entities: AddConfigEntryEntitiesCallback) -> None:
    async_add_entities([ContextSelect(entry.runtime_data)])


class ContextSelect(StimworldEntity, SelectEntity):
    key = "show"
    _attr_icon = "mdi:orbit-variant"
    _attr_options = CONTEXT_OPTIONS

    @property
    def current_option(self) -> str | None:
        ctx = self.data.get("context") or {}
        return ctx.get("context") if ctx.get("manual") else "auto"

    async def async_select_option(self, option: str) -> None:
        try:
            self.coordinator.take(await self.coordinator.api.set_context(option))
        except StimworldError as err:
            raise HomeAssistantError(str(err)) from err
