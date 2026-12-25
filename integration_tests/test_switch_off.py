"""Switching Wellbeing off: backed up first, its integration and entities gone, the Awake switch kept under its
name in Stimworld, Wellbeing's cards swapped for the Health card, and the app uninstalled."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.stimworld.const import DOMAIN

from test_stimworld import setup

WELLBEING = "wellbeing_tracker"
SIGNALS = {"charging": "binary_sensor.phone_is_charging", "sleep_tracking": "event.sleep_tracking"}
HOME = {"views": [{"sections": [{"cards": [
    {"type": "custom:wellbeing-outdoors-card"}, {"type": "custom:wellbeing-card", "person": "u1"},
    {"type": "tile", "entity": "light.kitchen"}]}]}]}
LIFE = {"views": [{"sections": [{"cards": [
    {"type": "heading", "heading": "Meds"}, {"type": "tile", "entity": "button.dex_log_dose"},
    {"type": "tile", "entity": "sensor.dex_supply_left"}, {"type": "tile", "entity": "switch.wellbeing_pops_awake"}]}]}]}


async def wellbeing(hass):
    """Wellbeing as it is on Pops's Home Assistant: its entry with the Awake signals, and its entities."""
    entry = MockConfigEntry(domain=WELLBEING, data={"url": "http://882b0587-wellbeing-tracker:8099", "token": "k"},
                            options={"people": {"u1": SIGNALS}}, title="Wellbeing Tracker")
    entry.add_to_hass(hass)
    reg = er.async_get(hass)
    for domain, unique, object_id in (("switch", "u1_awake", "wellbeing_pops_awake"), ("button", "u1_18_log", "dex_log_dose"),
                                      ("sensor", "u1_18_supply", "dex_supply_left")):
        reg.async_get_or_create(domain, WELLBEING, unique, suggested_object_id=object_id, config_entry=entry)
    hass.states.async_set("switch.wellbeing_pops_awake", "on", {"friendly_name": "Wellbeing Pops Awake"})
    return entry


async def dashboards(hass):
    from homeassistant.components.lovelace.const import LOVELACE_DATA
    assert await async_setup_component(hass, "lovelace", {})
    data = hass.data[LOVELACE_DATA]
    await data.dashboards[None].async_save(HOME)
    life = MagicMock(mode="storage", url_path="life-dashboard")
    life.async_load = AsyncMock(return_value=LIFE)
    life.async_save = AsyncMock()
    data.dashboards["life-dashboard"] = life
    yaml = MagicMock(mode="yaml", url_path="old-yaml")
    yaml.async_load = AsyncMock(return_value={"views": [{"cards": [{"type": "custom:wellbeing-card"}]}]})
    data.dashboards["old-yaml"] = yaml
    await data.resources.async_load()
    data.resources.loaded = True
    await data.resources.async_create_item({"res_type": "module", "url": "/wellbeing_tracker/wellbeing-card.js?v=0.38.0"})
    return data, life


def manager(fail_backup=False):
    m = MagicMock()
    m.async_get_addon_info = AsyncMock(return_value=MagicMock(version="0.38.0", state="started"))
    m.async_create_backup = AsyncMock(side_effect=HomeAssistantError("Supervisor is busy") if fail_backup else None)
    m.async_uninstall_addon = AsyncMock()
    return m


async def switch_off(hass, m):
    with patch("custom_components.stimworld.switch_off.AddonManager", return_value=m), \
         patch("custom_components.stimworld.switch_off._remove_files") as files:
        out = await hass.services.async_call(DOMAIN, "switch_off_wellbeing", {}, blocking=True, return_response=True)
    return out, files


async def test_switching_off_moves_everything_and_keeps_the_awake_switch(hass: HomeAssistant, aioclient_mock):
    data, life = await dashboards(hass)
    wb = await wellbeing(hass)
    entry = await setup(hass, aioclient_mock)
    aioclient_mock.post("http://local-stimworld:8099/api/integration/health/wake_source", json={})
    m = manager()
    out, files = await switch_off(hass, m)
    await hass.async_block_till_done()
    m.async_create_backup.assert_awaited_once()
    m.async_uninstall_addon.assert_awaited_once()
    files.assert_called_once()
    assert hass.config_entries.async_get_entry(wb.entry_id) is None
    reg = er.async_get(hass)
    assert reg.async_get("button.dex_log_dose") is None and reg.async_get("sensor.dex_supply_left") is None
    # the Awake switch, from Stimworld now, under the same id and with the same signals
    awake = reg.async_get("switch.wellbeing_pops_awake")
    assert awake.platform == DOMAIN and entry.options["awake"]["u1"]["settings"] == SIGNALS
    assert hass.states.get("switch.wellbeing_pops_awake").state == "on"
    # dashboards: Wellbeing's card and removed entities become one Health card; the Outdoors card stays
    home = (await data.dashboards[None].async_load(False))["views"][0]["sections"][0]["cards"]
    assert [c["type"] for c in home] == ["custom:wellbeing-outdoors-card", "custom:stimworld-health-card", "tile"]
    saved = life.async_save.await_args.args[0]["views"][0]["sections"][0]["cards"]
    assert [c.get("entity") or c["type"] for c in saved] == ["heading", "custom:stimworld-health-card", "switch.wellbeing_pops_awake"]
    assert not [r for r in data.resources.async_items() if "wellbeing_tracker" in r["url"]]
    assert out["left_alone"] == ["old-yaml"] and sorted(out["dashboards"]) == ["default", "life-dashboard"]


async def test_a_failed_backup_changes_nothing(hass: HomeAssistant, aioclient_mock):
    wb = await wellbeing(hass)
    await setup(hass, aioclient_mock)
    m = manager(fail_backup=True)
    with pytest.raises(HomeAssistantError, match="Backing up Wellbeing.*Supervisor is busy"):
        await switch_off(hass, m)
    assert hass.config_entries.async_get_entry(wb.entry_id) is not None
    m.async_uninstall_addon.assert_not_awaited()


async def test_without_wellbeing_there_is_nothing_to_move(hass: HomeAssistant, aioclient_mock):
    await setup(hass, aioclient_mock)
    out, _ = await switch_off(hass, manager())
    assert out["done"] == ["nothing to switch off: Wellbeing isn't set up"]


async def test_only_an_admin_can_switch_off(hass: HomeAssistant, aioclient_mock, hass_read_only_user):
    from homeassistant.core import Context
    from homeassistant.exceptions import Unauthorized
    await wellbeing(hass)
    await setup(hass, aioclient_mock)
    with pytest.raises(Unauthorized):
        await hass.services.async_call(DOMAIN, "switch_off_wellbeing", {}, blocking=True, return_response=True,
                                       context=Context(user_id=hass_read_only_user.id))
