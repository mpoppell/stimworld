"""The companion integration against a pretend Stimworld app."""

from unittest.mock import patch

import pytest
from homeassistant import config_entries
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.stimworld.const import DOMAIN

URL = "http://local-stimworld:8099"
CONNECTION = {"url": URL, "token": "secret"}


def overview(context="both", manual=False, timer=None, home_items=None, work_items=None):
    home = home_items if home_items is not None else [
        {"id": 1, "title": "Bins out", "description": "", "due": "2026-12-07", "today": True, "focus": False,
         "importance": "normal", "status": "open"},
        {"id": 2, "title": "Milk", "description": "", "due": None, "today": False, "focus": False,
         "importance": "normal", "status": "done"},
    ]
    work = work_items if work_items is not None else [
        {"id": 3, "title": "Fix nav", "description": "mobile", "due": "2026-12-07", "today": True, "focus": True,
         "importance": "critical", "status": "open"},
    ]
    return {
        "version": "0.1.0", "panel_path": "/local_stimworld",
        "context": {"context": context, "label": context.title(), "manual": manual, "reason": "Working from home",
                    "auto": "both", "auto_reason": "Working from home", "where": "home", "holiday": False,
                    "working_hours": True},
        "timer": timer or {"status": "idle", "phase": None, "mode": None},
        "lists": {
            "home": {"open": 1, "today": 1, "done_today": 1, "items": home},
            "work": {"open": 1, "today": 1, "done_today": 0, "items": work},
        },
        "focus": [], "seconds_today": 1500,
    }


async def setup(hass, aioclient_mock, data=None):
    aioclient_mock.get(f"{URL}/api/integration/overview", json=data or overview())
    entry = MockConfigEntry(domain=DOMAIN, data=CONNECTION, unique_id=DOMAIN)
    entry.add_to_hass(hass)
    with patch("custom_components.stimworld.read_connection", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry


async def test_one_click_setup(hass: HomeAssistant, aioclient_mock):
    aioclient_mock.get(f"{URL}/api/integration/overview", json=overview())
    with patch("custom_components.stimworld.config_flow.read_connection", return_value=CONNECTION), \
         patch("custom_components.stimworld.read_connection", return_value=None):
        result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
        assert result["type"] == "form"
        result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
        assert result["type"] == "create_entry" and result["data"] == CONNECTION
        await hass.async_block_till_done()
    assert all(call[3]["Authorization"] == "Bearer secret" for call in aioclient_mock.mock_calls)


async def test_setup_needs_the_app(hass: HomeAssistant):
    with patch("custom_components.stimworld.config_flow.read_connection", return_value=None):
        result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert result["type"] == "abort" and result["reason"] == "no_app"


async def test_entities(hass: HomeAssistant, aioclient_mock):
    timer = {"status": "running", "phase": "focus", "mode": "pomodoro", "item_id": 3, "item_title": "Fix nav",
             "round": 2, "rounds": 4, "ends_at": "2026-12-07T10:25:00+11:00", "remaining": 900}
    await setup(hass, aioclient_mock, overview(timer=timer))
    ctx = hass.states.get("sensor.stimworld_context")
    assert ctx.state == "both" and ctx.attributes["mode"] == "auto" and ctx.attributes["reason"] == "Working from home"
    assert hass.states.get("select.stimworld_show").state == "auto"
    t = hass.states.get("sensor.stimworld_timer")
    assert t.state == "focus" and t.attributes["task"] == "Fix nav" and t.attributes["round"] == 2
    assert hass.states.get("sensor.stimworld_timer_ends").state == "2026-12-06T23:25:00+00:00"
    home = hass.states.get("sensor.stimworld_home_tasks_today")
    assert home.state == "1" and home.attributes["today"] == ["Bins out"]
    assert hass.states.get("sensor.stimworld_time_logged_today").state == "25"
    assert hass.states.get("todo.stimworld_home_tasks").state == "1"  # open items
    assert hass.states.get("todo.stimworld_work_tasks").state == "1"
    assert hass.states.get("button.stimworld_start_pomodoro") is not None


async def test_todo_list_items_and_changes(hass: HomeAssistant, aioclient_mock):
    await setup(hass, aioclient_mock)
    result = await hass.services.async_call("todo", "get_items", {"status": ["needs_action", "completed"]},
                                            target={"entity_id": "todo.stimworld_home_tasks"},
                                            blocking=True, return_response=True)
    items = result["todo.stimworld_home_tasks"]["items"]
    assert [(i["summary"], i["status"]) for i in items] == [("Bins out", "needs_action"), ("Milk", "completed")]
    assert items[0]["due"] == "2026-12-07"

    aioclient_mock.post(f"{URL}/api/integration/add", json={**overview(), "item": {"id": 9}})
    await hass.services.async_call("todo", "add_item", {"item": "Call the plumber"},
                                   target={"entity_id": "todo.stimworld_home_tasks"}, blocking=True)
    assert aioclient_mock.mock_calls[-1][2] == {"title": "Call the plumber", "context": "home", "parse": False}

    aioclient_mock.post(f"{URL}/api/integration/item", json=overview())
    await hass.services.async_call("todo", "update_item", {"item": "Bins out", "status": "completed"},
                                   target={"entity_id": "todo.stimworld_home_tasks"}, blocking=True)
    assert aioclient_mock.mock_calls[-1][2] == {"id": 1, "action": "complete"}
    await hass.services.async_call("todo", "update_item", {"item": "Fix nav", "rename": "Fix mobile nav"},
                                   target={"entity_id": "todo.stimworld_work_tasks"}, blocking=True)
    assert aioclient_mock.mock_calls[-1][2] == {"id": 3, "action": "update", "title": "Fix mobile nav"}
    await hass.services.async_call("todo", "remove_item", {"item": ["Fix nav"]},
                                   target={"entity_id": "todo.stimworld_work_tasks"}, blocking=True)
    assert aioclient_mock.mock_calls[-1][2] == {"id": 3, "action": "delete"}


async def test_actions(hass: HomeAssistant, aioclient_mock):
    await setup(hass, aioclient_mock)
    aioclient_mock.post(f"{URL}/api/integration/add",
                        json={**overview(), "item": {"id": 10, "title": "Order toner", "contexts": ["work"]}})
    resp = await hass.services.async_call(DOMAIN, "add_task", {"title": "Order toner", "context": "work",
                                                               "planned_day": "2026-12-08"},
                                          blocking=True, return_response=True)
    assert resp == {"id": 10, "title": "Order toner", "contexts": ["work"], "created": True}
    assert aioclient_mock.mock_calls[-1][2] == {"title": "Order toner", "context": "work", "planned_day": "2026-12-08"}

    # an appliance: one open task per key, a reminder, and ticked off by the next cycle
    await hass.services.async_call(DOMAIN, "add_task", {"title": "Unload the dishwasher", "stream": "Chores",
                                                        "key": "dishwasher", "remind_in": 60}, blocking=True)
    assert aioclient_mock.mock_calls[-1][2] == {"title": "Unload the dishwasher", "stream": "Chores", "key": "dishwasher", "remind_in": 60}
    aioclient_mock.post(f"{URL}/api/integration/complete", json={**overview(), "completed": 1})
    resp = await hass.services.async_call(DOMAIN, "complete_task", {"key": "dishwasher"}, blocking=True, return_response=True)
    assert resp == {"completed": 1} and aioclient_mock.mock_calls[-1][2] == {"key": "dishwasher"}

    aioclient_mock.post(f"{URL}/api/integration/context", json=overview("work", manual=True))
    await hass.services.async_call("select", "select_option", {"option": "work"},
                                   target={"entity_id": "select.stimworld_show"}, blocking=True)
    await hass.async_block_till_done()
    assert hass.states.get("sensor.stimworld_context").state == "work"
    assert hass.states.get("select.stimworld_show").state == "work"

    aioclient_mock.post(f"{URL}/api/integration/timer", json=overview())
    await hass.services.async_call(DOMAIN, "timer", {"action": "start", "task": "nav"}, blocking=True)
    assert aioclient_mock.mock_calls[-1][2] == {"action": "start", "item": "nav"}
    await hass.services.async_call("button", "press", target={"entity_id": "button.stimworld_stop_timer"}, blocking=True)
    assert aioclient_mock.mock_calls[-1][2] == {"action": "stop"}


async def test_refreshes_when_the_app_says_so(hass: HomeAssistant, aioclient_mock):
    await setup(hass, aioclient_mock)
    aioclient_mock.clear_requests()
    aioclient_mock.get(f"{URL}/api/integration/overview", json=overview("home"))
    hass.bus.async_fire("stimworld_updated", {"what": "context"})
    await hass.async_block_till_done()
    import asyncio
    await asyncio.sleep(0.1)
    await hass.async_block_till_done()
    assert hass.states.get("sensor.stimworld_context").state == "home"


async def test_import_email(hass: HomeAssistant, aioclient_mock):
    await setup(hass, aioclient_mock)
    aioclient_mock.post(f"{URL}/api/integration/email", json=overview())
    await hass.services.async_call(DOMAIN, "import_email", {"id": "AAMk1", "subject": "Sprint review deck", "sender": "Priya"},
                                   blocking=True)
    assert aioclient_mock.mock_calls[-1][2] == {"source": "outlook", "emails": [
        {"id": "AAMk1", "subject": "Sprint review deck", "sender": "Priya", "flagged": True}]}


CARD = {"allowed": True, "next_dose": {"name": "Evening tablet", "time": "9pm", "amount": "100 mcg"},
        "running_out": [], "last_night": None, "doses": {"taken": 1, "total": 2}}


async def test_the_health_card_asks_the_app_for_whoever_is_looking(hass: HomeAssistant, aioclient_mock, hass_client,
                                                                  hass_admin_user):
    await setup(hass, aioclient_mock)
    aioclient_mock.get(f"{URL}/api/integration/health/card", json=CARD)
    client = await hass_client()
    r = await client.get("/api/stimworld/health_card")
    assert r.status == 200 and await r.json() == CARD
    method, url, _, headers = aioclient_mock.mock_calls[-1]
    assert str(url).endswith(f"/api/integration/health/card?user_id={hass_admin_user.id}")
    assert headers["Authorization"] == "Bearer secret"


async def test_the_health_card_needs_a_signed_in_person(hass: HomeAssistant, aioclient_mock, hass_client_no_auth):
    await setup(hass, aioclient_mock)
    r = await (await hass_client_no_auth()).get("/api/stimworld/health_card")
    assert r.status == 401


async def test_the_health_card_script_is_served(hass: HomeAssistant, aioclient_mock, hass_client):
    await setup(hass, aioclient_mock)
    r = await (await hass_client()).get("/stimworld_static/stimworld-health-card.js")  # HEALTH_CARD_URL
    assert r.status == 200 and "stimworld-health-card" in await r.text()


def resource_urls(hass):
    from homeassistant.components.lovelace.const import LOVELACE_DATA
    return sorted(item["url"] for item in hass.data[LOVELACE_DATA].resources.async_items())


async def test_the_outdoors_card_comes_from_stimworld_under_both_names(hass: HomeAssistant, aioclient_mock, hass_client):
    from homeassistant.loader import async_get_integration
    from homeassistant.setup import async_setup_component

    from custom_components.stimworld.card import HEALTH_CARD_URL, OUTDOORS_CARD_URL
    assert await async_setup_component(hass, "lovelace", {})
    await setup(hass, aioclient_mock)
    text = await (await (await hass_client()).get(OUTDOORS_CARD_URL)).text()
    # the new name, and Wellbeing's, so cards already on dashboards keep working once Wellbeing is gone
    assert '["stimworld-outdoors-card", "wellbeing-outdoors-card"]' in text and "customElements.define(name" in text
    version = (await async_get_integration(hass, DOMAIN)).version
    assert resource_urls(hass) == sorted([f"{HEALTH_CARD_URL}?v={version}", f"{OUTDOORS_CARD_URL}?v={version}"])


async def test_the_outdoors_card_loads_everywhere_when_resources_are_yaml(hass: HomeAssistant, aioclient_mock):
    from homeassistant.components.frontend import DATA_EXTRA_MODULE_URL
    from homeassistant.setup import async_setup_component

    from custom_components.stimworld.card import OUTDOORS_CARD_URL
    assert await async_setup_component(hass, "lovelace", {"lovelace": {"resource_mode": "yaml"}})
    await setup(hass, aioclient_mock)
    assert any(u.startswith(OUTDOORS_CARD_URL) for u in hass.data[DATA_EXTRA_MODULE_URL].urls)


async def test_the_health_cards_log_button_logs_for_whoever_is_looking(hass: HomeAssistant, aioclient_mock, hass_client,
                                                                      hass_admin_user):
    await setup(hass, aioclient_mock)
    aioclient_mock.post(f"{URL}/api/integration/health/log", json={"allowed": True, "logged": "Evening tablet", "named": False})
    r = await (await hass_client()).post("/api/stimworld/health_card/log")
    assert r.status == 200 and (await r.json())["logged"] == "Evening tablet"
    assert aioclient_mock.mock_calls[-1][2] == {"user_id": hass_admin_user.id}


async def assist(hass, intent_type, slots=None, user_id=None):
    from homeassistant.core import Context
    from homeassistant.helpers import intent
    return await intent.async_handle(hass, "test", intent_type, {k: {"value": v} for k, v in (slots or {}).items()},
                                     context=Context(user_id=user_id))


async def test_assist_logs_the_next_dose_without_naming_it(hass: HomeAssistant, aioclient_mock, hass_admin_user):
    await setup(hass, aioclient_mock)
    aioclient_mock.post(f"{URL}/api/integration/health/log", json={"allowed": True, "logged": "Evening tablet", "named": False})
    out = await assist(hass, "StimworldLogMedicine", user_id=hass_admin_user.id)
    assert out.speech["plain"]["speech"] == "Logged."
    assert aioclient_mock.mock_calls[-1][2] == {"user_id": hass_admin_user.id}


async def test_assist_names_the_medicine_only_when_you_did(hass: HomeAssistant, aioclient_mock, hass_admin_user):
    await setup(hass, aioclient_mock)
    aioclient_mock.post(f"{URL}/api/integration/health/log", json={"allowed": True, "logged": "Evening tablet", "named": True})
    out = await assist(hass, "StimworldLogMedicine", {"medicine": "evening tablet"}, hass_admin_user.id)
    assert out.speech["plain"]["speech"] == "Logged your Evening tablet."
    assert aioclient_mock.mock_calls[-1][2] == {"user_id": hass_admin_user.id, "medicine": "evening tablet"}


async def test_assist_says_when_the_next_dose_is(hass: HomeAssistant, aioclient_mock, hass_admin_user):
    await setup(hass, aioclient_mock)
    aioclient_mock.get(f"{URL}/api/integration/health/next", json={"allowed": True, "next": {"name": "Evening tablet", "time": "9pm", "due": False}})
    out = await assist(hass, "StimworldNextDose", user_id=hass_admin_user.id)
    assert out.speech["plain"]["speech"] == "Your next dose is at 9pm."
    out = await assist(hass, "StimworldNextDose", {"which": "yes"}, hass_admin_user.id)
    assert out.speech["plain"]["speech"] == "Your next dose is Evening tablet, at 9pm."


async def test_assist_refuses_other_accounts(hass: HomeAssistant, aioclient_mock):
    await setup(hass, aioclient_mock)
    aioclient_mock.post(f"{URL}/api/integration/health/log", json={"allowed": False})
    aioclient_mock.get(f"{URL}/api/integration/health/next", json={"allowed": False})
    for kind in ("StimworldLogMedicine", "StimworldNextDose"):
        out = await assist(hass, kind, user_id="someone-else")
        assert out.speech["plain"]["speech"] == "I can't do that from here."
    out = await assist(hass, "StimworldLogMedicine")  # no account at all, as from an automation
    assert out.speech["plain"]["speech"] == "I can't do that from here."
