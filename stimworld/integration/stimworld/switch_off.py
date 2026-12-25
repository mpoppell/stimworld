"""Switching Wellbeing off: the stimworld.switch_off_wellbeing action, which Stimworld's app calls when Pops presses
Switch off Wellbeing in Settings → Health.

In order, stopping at the first step that fails: back up Wellbeing's app; move each Awake switch's signals and entity
id here; remove Wellbeing's integration (and with it every Wellbeing entity); swap Wellbeing's dashboard cards, and
cards showing a removed Wellbeing entity, for one Health card; drop Wellbeing's dashboard resources; uninstall the app
and remove its integration's files. The backup always comes first, so a failure before it changes nothing.
Only an admin (or the app, through the Supervisor) may run it.
"""

from __future__ import annotations

import logging
import shutil
from typing import Any

from homeassistant.components.hassio import AddonManager
from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse
from homeassistant.exceptions import HomeAssistantError, Unauthorized
from homeassistant.helpers import entity_registry as er

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)
WELLBEING = "wellbeing_tracker"
HEALTH_CARD = {"type": "custom:stimworld-health-card"}


async def setup_switch_off(hass: HomeAssistant) -> None:
    async def switch_off(call: ServiceCall) -> ServiceResponse:
        if call.context.user_id:
            user = await hass.auth.async_get_user(call.context.user_id)
            if not user or not user.is_admin:
                raise Unauthorized(context=call.context)
        return await switch_off_wellbeing(hass)

    hass.services.async_register(DOMAIN, "switch_off_wellbeing", switch_off, supports_response=SupportsResponse.ONLY)


async def switch_off_wellbeing(hass: HomeAssistant) -> dict[str, Any]:
    entries = hass.config_entries.async_entries(WELLBEING)
    ours = hass.config_entries.async_entries(DOMAIN)
    if not entries:
        return {"done": ["nothing to switch off: Wellbeing isn't set up"], "dashboards": [], "left_alone": []}
    if not ours:
        raise HomeAssistantError("Set up Stimworld's integration first")
    wb, entry = entries[0], ours[0]
    done: list[str] = []

    async def step(name: str, job):
        try:
            result = await job()
        except Exception as err:  # noqa: BLE001 - say which step stopped it, and why
            raise HomeAssistantError(f"{name} stopped the switch-off: {err}" + (f" (done: {', '.join(done)})" if done else "")) from err
        done.append(name)
        return result

    manager = AddonManager(hass, _LOGGER, "Wellbeing Tracker", _slug(wb.data.get("url")))
    installed = await _installed(manager)
    if installed:
        await step("Backing up Wellbeing", manager.async_create_backup)

    reg = er.async_get(hass)
    gone = {e.entity_id for e in er.async_entries_for_config_entry(reg, wb.entry_id)}
    awake = _awake(hass, reg, wb)

    async def remove() -> None:
        await hass.config_entries.async_remove(wb.entry_id)
    await step("Removing Wellbeing's integration", remove)

    async def move() -> None:
        for conf in awake.values():  # its old state must be gone, or the new switch would get "_2"
            if hass.states.get(conf["entity_id"]) is not None and reg.async_get(conf["entity_id"]) is None:
                hass.states.async_remove(conf["entity_id"])
        hass.config_entries.async_update_entry(entry, options={**(entry.options or {}), "awake": {**((entry.options or {}).get("awake") or {}), **awake}})
        await hass.async_block_till_done()
    await step("Moving the Awake switch", move)

    changed, left = await step("Changing the dashboards", lambda: _dashboards(hass, gone - {a["entity_id"] for a in awake.values()}))
    await step("Removing Wellbeing's dashboard resources", lambda: _resources(hass))
    if installed:
        await step("Uninstalling Wellbeing", manager.async_uninstall_addon)
    await step("Removing Wellbeing's files", lambda: hass.async_add_executor_job(_remove_files, hass.config.path("custom_components", WELLBEING)))
    return {"done": done, "dashboards": changed, "left_alone": left}


def _slug(url: str | None) -> str:
    """http://882b0587-wellbeing-tracker:8099 → 882b0587_wellbeing_tracker, the app's slug."""
    host = (url or "").split("//")[-1].split(":")[0]
    return host.replace("-", "_") or "local_wellbeing_tracker"


async def _installed(manager: AddonManager) -> bool:
    try:
        info = await manager.async_get_addon_info()
    except HomeAssistantError:
        return False  # removed by hand already, or not on a Supervisor install
    return getattr(info, "state", None) not in (None, "not_installed")


def _awake(hass: HomeAssistant, reg: er.EntityRegistry, wb) -> dict[str, dict]:
    """Each Awake switch's signals, entity id and name, keyed by person."""
    out = {}
    for uid, signals in ((wb.options or {}).get("people") or {}).items():
        entity_id = reg.async_get_entity_id("switch", WELLBEING, f"{uid}_awake")
        if not entity_id:
            continue
        state = hass.states.get(entity_id)
        name = (state.attributes.get("friendly_name") if state else None) or entity_id.split(".", 1)[1].replace("_", " ").title()
        out[uid] = {"entity_id": entity_id, "name": name, "settings": dict(signals)}
    return out


def _swap(cards: list, gone: set[str]) -> tuple[list, bool]:
    """Wellbeing's cards, and cards showing a removed entity, become one Health card where the first of them was."""
    out, health, changed = [], False, False
    for card in cards:
        if not isinstance(card, dict):
            out.append(card)
            continue
        if str(card.get("type", "")) == "custom:wellbeing-card" or _shows(card, gone):
            changed = True
            if not health:
                out.append(dict(HEALTH_CARD))
                health = True
            continue
        inner = dict(card)
        for key in ("cards", "sections"):
            if isinstance(card.get(key), list):
                inner[key], c = _swap(card[key], gone)
                changed = changed or c
        out.append(inner)
    return out, changed


def _shows(card: dict, gone: set[str]) -> bool:
    ids = [card.get("entity")] + [e if isinstance(e, str) else (e or {}).get("entity") for e in card.get("entities") or []]
    return any(i in gone for i in ids if i)


async def _dashboards(hass: HomeAssistant, gone: set[str]) -> tuple[list[str], list[str]]:
    from homeassistant.components.lovelace.const import LOVELACE_DATA
    data = hass.data.get(LOVELACE_DATA)
    changed, left = [], []
    for key, dash in (getattr(data, "dashboards", None) or {}).items():
        try:
            config = await dash.async_load(False)
        except Exception:  # noqa: BLE001 - an empty or broken dashboard has nothing of Wellbeing's
            continue
        views = (config or {}).get("views") or []
        new_views, c = _swap(views, gone)
        if not c:
            continue
        if getattr(dash, "mode", "storage") != "storage":
            left.append(key or "default")
            continue
        await dash.async_save({**config, "views": new_views})
        changed.append(key or "default")
    return changed, left


async def _resources(hass: HomeAssistant) -> None:
    from homeassistant.components.lovelace.const import LOVELACE_DATA
    data = hass.data.get(LOVELACE_DATA)
    resources = getattr(data, "resources", None)
    if resources is None or not hasattr(resources, "async_delete_item"):
        return
    if not resources.loaded:
        await resources.async_load()
        resources.loaded = True
    for item in list(resources.async_items()):
        if str(item.get("url", "")).startswith(f"/{WELLBEING}/"):
            await resources.async_delete_item(item["id"])


def _remove_files(path: str) -> None:
    shutil.rmtree(path, ignore_errors=True)
