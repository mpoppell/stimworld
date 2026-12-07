"""Everything Stimworld adds sits on one device."""

from __future__ import annotations

from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import StimworldCoordinator


def device(coordinator: StimworldCoordinator) -> DeviceInfo:
    panel = (coordinator.data or {}).get("panel_path")
    return DeviceInfo(
        identifiers={(DOMAIN, "stimworld")}, name="Stimworld", manufacturer="Stimworld",
        sw_version=(coordinator.data or {}).get("version"), entry_type=DeviceEntryType.SERVICE,
        # "Visit" on the device page opens the Stimworld app inside Home Assistant
        configuration_url=f"homeassistant:/{panel}" if panel else None)


class StimworldEntity(CoordinatorEntity[StimworldCoordinator]):
    _attr_has_entity_name = True
    key = ""

    def __init__(self, coordinator: StimworldCoordinator) -> None:
        super().__init__(coordinator)
        self._attr_unique_id = f"stimworld_{self.key}"
        self._attr_translation_key = self.key
        self._attr_device_info = device(coordinator)

    @property
    def data(self) -> dict:
        return self.coordinator.data or {}
