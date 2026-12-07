"""Timer buttons: one press each. Work with any card that presses buttons."""

from __future__ import annotations

from homeassistant.components.button import ButtonEntity
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

from . import StimworldConfigEntry
from .api import StimworldError
from .entity import StimworldEntity

BUTTONS = {
    # key: (action, icon)
    "start_pomodoro": ("start", "mdi:play-circle-outline"),
    "pause_resume": ("toggle", "mdi:play-pause"),
    "skip": ("skip", "mdi:skip-next-outline"),
    "stop_timer": ("stop", "mdi:stop-circle-outline"),
}


async def async_setup_entry(hass: HomeAssistant, entry: StimworldConfigEntry,
                            async_add_entities: AddConfigEntryEntitiesCallback) -> None:
    async_add_entities([TimerButton(entry.runtime_data, key) for key in BUTTONS])


class TimerButton(StimworldEntity, ButtonEntity):
    def __init__(self, coordinator, key: str) -> None:
        self.key = key
        self.action, self._attr_icon = BUTTONS[key]
        super().__init__(coordinator)

    async def async_press(self) -> None:
        try:
            extra = {"mode": "pomodoro"} if self.action == "start" else {}
            self.coordinator.take(await self.coordinator.api.timer(self.action, **extra))
        except StimworldError as err:
            raise HomeAssistantError(str(err)) from err
