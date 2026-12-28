"""Stimworld: entities, to-do lists and actions for the Stimworld app.

The app holds the tasks, the Home / Work context and the timer. This integration shows them in
Home Assistant: a context sensor and select, timer sensors and buttons, a Home and a Work to-do
list (so Assist can add and tick off tasks), and actions for automations and scripts.
"""

from __future__ import annotations

import logging
from pathlib import Path

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.typing import ConfigType

from homeassistant.loader import async_get_integration

from .api import StimworldApi, StimworldError, read_connection
from .card import setup_card
from .assist import setup_intents
from .assist_tasks import setup_task_intents
from .switch_off import setup_switch_off
from .const import CONTEXT_OPTIONS, DOMAIN, UPDATED_EVENT
from .coordinator import StimworldCoordinator

_LOGGER = logging.getLogger(__name__)
PLATFORMS = [Platform.BUTTON, Platform.SELECT, Platform.SENSOR, Platform.SWITCH, Platform.TODO]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
HERE = Path(__file__).parent

type StimworldConfigEntry = ConfigEntry[StimworldCoordinator]

ADD_TASK_SCHEMA = vol.Schema({
    vol.Required("title"): cv.string,
    vol.Optional("context"): vol.In(["home", "work"]),
    vol.Optional("stream"): cv.string,
    vol.Optional("planned_day"): cv.date,
    vol.Optional("importance"): vol.In(["critical", "high", "normal", "low"]),
    vol.Optional("description"): cv.string,
    vol.Optional("focus"): cv.boolean,
    vol.Optional("key"): cv.string,
    vol.Optional("remind_in"): vol.All(vol.Coerce(int), vol.Range(min=0, max=10080)),
})
COMPLETE_SCHEMA = vol.Schema({vol.Required("key"): cv.string})
CONTEXT_SCHEMA = vol.Schema({vol.Required("context"): vol.In(CONTEXT_OPTIONS)})
EMAIL_SCHEMA = vol.Schema({
    vol.Required("id"): cv.string,
    vol.Optional("subject", default=""): cv.string,
    vol.Optional("sender"): cv.string,
    vol.Optional("received"): cv.string,
    vol.Optional("link"): cv.string,
    vol.Optional("flagged", default=True): cv.boolean,
    vol.Optional("source", default="outlook"): vol.In(["outlook"]),
})
TIMER_SCHEMA = vol.Schema({
    vol.Required("action"): vol.In(["start", "pause", "resume", "stop", "skip", "next", "toggle"]),
    vol.Optional("mode"): vol.In(["pomodoro", "timer"]),
    vol.Optional("task"): cv.string,
    vol.Optional("intent"): cv.string,
})


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """The actions, the dashboard cards and the Health and task intents for Assist, set up once."""
    await setup_card(hass, str((await async_get_integration(hass, DOMAIN)).version))
    setup_intents(hass)
    await setup_task_intents(hass)
    await setup_switch_off(hass)

    def coordinator() -> StimworldCoordinator:
        entries = hass.config_entries.async_loaded_entries(DOMAIN)
        if not entries:
            raise ServiceValidationError("Stimworld isn't set up")
        return entries[0].runtime_data

    async def add_task(call: ServiceCall) -> ServiceResponse:
        coord = coordinator()
        day = call.data.get("planned_day")
        try:
            fresh = await coord.api.add(
                call.data["title"], context=call.data.get("context"), stream=call.data.get("stream"),
                planned_day=day.isoformat() if day else None, importance=call.data.get("importance"),
                description=call.data.get("description"), focus=call.data.get("focus"),
                key=call.data.get("key"), remind_in=call.data.get("remind_in"))
        except StimworldError as err:
            raise HomeAssistantError(str(err)) from err
        coord.take(fresh)
        item = fresh.get("item") or {}
        return {"id": item.get("id"), "title": item.get("title"), "contexts": item.get("contexts", []),
                "created": fresh.get("created", True)}

    async def complete_task(call: ServiceCall) -> ServiceResponse:
        coord = coordinator()
        try:
            fresh = await coord.api.complete(call.data["key"])
        except StimworldError as err:
            raise HomeAssistantError(str(err)) from err
        coord.take(fresh)
        return {"completed": fresh.get("completed", 0)}

    async def set_context(call: ServiceCall) -> None:
        coord = coordinator()
        try:
            coord.take(await coord.api.set_context(call.data["context"]))
        except StimworldError as err:
            raise HomeAssistantError(str(err)) from err

    async def timer(call: ServiceCall) -> None:
        coord = coordinator()
        try:
            coord.take(await coord.api.timer(call.data["action"], mode=call.data.get("mode"),
                                              item=call.data.get("task"), intent=call.data.get("intent")))
        except StimworldError as err:
            raise HomeAssistantError(str(err)) from err

    async def import_email(call: ServiceCall) -> None:
        """A flagged (or unflagged) email from Outlook: it becomes a task, or comes off the lists."""
        coord = coordinator()
        email = {k: v for k, v in call.data.items() if k != "source"}
        try:
            fresh = await coord.api.import_email([email], call.data["source"])
        except StimworldError as err:
            raise HomeAssistantError(str(err)) from err
        coord.take(fresh)

    hass.services.async_register(DOMAIN, "import_email", import_email, schema=EMAIL_SCHEMA)
    hass.services.async_register(DOMAIN, "add_task", add_task, schema=ADD_TASK_SCHEMA,
                                 supports_response=SupportsResponse.OPTIONAL)
    hass.services.async_register(DOMAIN, "complete_task", complete_task, schema=COMPLETE_SCHEMA,
                                 supports_response=SupportsResponse.OPTIONAL)
    hass.services.async_register(DOMAIN, "set_context", set_context, schema=CONTEXT_SCHEMA)
    hass.services.async_register(DOMAIN, "timer", timer, schema=TIMER_SCHEMA)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: StimworldConfigEntry) -> bool:
    # The app may have moved or changed its key; it always writes the current ones next to us.
    latest = await hass.async_add_executor_job(read_connection, HERE)
    if latest and latest != {"url": entry.data.get("url"), "token": entry.data.get("token")}:
        hass.config_entries.async_update_entry(entry, data={**entry.data, **latest})
    api = StimworldApi(async_get_clientsession(hass), entry.data["url"], entry.data["token"])
    coordinator = StimworldCoordinator(hass, entry, api)
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = coordinator

    async def on_update(_event) -> None:
        await coordinator.async_request_refresh()

    entry.async_on_unload(hass.bus.async_listen(UPDATED_EVENT, on_update))
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_options_changed))
    return True


async def _options_changed(hass: HomeAssistant, entry: StimworldConfigEntry) -> None:
    """New Awake signals, or Awake switches moved from Wellbeing: start the switches again with them."""
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: StimworldConfigEntry) -> bool:
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
