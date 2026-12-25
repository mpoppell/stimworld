"""Setting up Stimworld's integration with an Awake switch, as Wellbeing's tests set up Wellbeing's.

Wellbeing's tests give options as {"people": {user_id: signals}}; here that becomes the shape the switch-off
leaves: {"awake": {user_id: {"entity_id", "name", "settings"}}}, keeping Wellbeing's entity id."""

from unittest.mock import patch

from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.stimworld.const import DOMAIN
from test_stimworld import CONNECTION, URL, overview

ENTITY = "switch.wellbeing_matthew_poppell_awake"


def person(uid: str = "u1", name: str = "Matthew Poppell") -> dict:
    return {"user_id": uid, "name": name, "delivery": {"devices": []}}


async def setup(hass, aioclient_mock, *people, options=None):
    people = people or (person(),)
    signals = (options or {}).get("people") or {p["user_id"]: {} for p in people}
    awake = {uid: {"entity_id": ENTITY, "name": "Wellbeing Matthew Poppell Awake", "settings": s} for uid, s in signals.items()}
    aioclient_mock.get(f"{URL}/api/integration/overview", json=overview())
    aioclient_mock.get(f"{URL}/api/integration/health/people", json={"people": {p["user_id"]: p for p in people}})
    aioclient_mock.post(f"{URL}/api/integration/health/wake_source", json=people[0])
    entry = MockConfigEntry(domain=DOMAIN, data=CONNECTION, unique_id=DOMAIN, options={"awake": awake})
    entry.add_to_hass(hass)
    with patch("custom_components.stimworld.read_connection", return_value=None):
        assert await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    return entry
