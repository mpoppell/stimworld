"""Health in Assist: "log my medicine" and "when's my next dose", for Pops's GPT assistant.

Home Assistant's Assist API offers intents with a description to the assistant as tools. Replies are short,
and name the medicine only when asked. Stimworld decides who may: any account it doesn't give Everything
(or no account, as from an automation) gets "I can't do that from here."
"""

from __future__ import annotations

import voluptuous as vol

from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import intent

from .api import StimworldError
from .const import DOMAIN

NOT_HERE = "I can't do that from here."


def _api(hass: HomeAssistant):
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    return entries[0].runtime_data.api if entries else None


def _say(intent_obj: intent.Intent, text: str) -> intent.IntentResponse:
    response = intent_obj.create_response()
    response.async_set_speech(text)
    return response


class LogMedicine(intent.IntentHandler):
    intent_type = "StimworldLogMedicine"
    description = "Log that the user has taken their medicine. Give the medicine's name only if the user said it."
    slot_schema = {vol.Optional("medicine"): cv.string}
    platforms = None

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        api, user_id = _api(intent_obj.hass), intent_obj.context.user_id
        if not api or not user_id:
            return _say(intent_obj, NOT_HERE)
        slots = self.async_validate_slots(intent_obj.slots)
        medicine = (slots.get("medicine") or {}).get("value")
        try:
            out = await api.health_log(user_id, medicine)
        except StimworldError as err:
            return _say(intent_obj, str(err))
        if not out.get("allowed"):
            return _say(intent_obj, NOT_HERE)
        return _say(intent_obj, f"Logged your {out['logged']}." if out.get("named") else "Logged.")


class NextDose(intent.IntentHandler):
    intent_type = "StimworldNextDose"
    description = ("Say when the user's next medicine dose is due. Set which to yes only if the user asked "
                   "which medicine it is.")
    slot_schema = {vol.Optional("which"): cv.string}
    platforms = None

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        api, user_id = _api(intent_obj.hass), intent_obj.context.user_id
        if not api or not user_id:
            return _say(intent_obj, NOT_HERE)
        slots = self.async_validate_slots(intent_obj.slots)
        which = str((slots.get("which") or {}).get("value") or "").lower() in ("yes", "true", "1")
        try:
            out = await api.health_next(user_id)
        except StimworldError as err:
            return _say(intent_obj, str(err))
        if not out.get("allowed"):
            return _say(intent_obj, NOT_HERE)
        nxt = out.get("next")
        if not nxt:
            return _say(intent_obj, "No more doses today.")
        if nxt.get("due"):
            return _say(intent_obj, f"Your {nxt['name']} is due now." if which else "A dose is due now.")
        return _say(intent_obj, f"Your next dose is {nxt['name']}, at {nxt['time']}." if which else f"Your next dose is at {nxt['time']}.")


def setup_intents(hass: HomeAssistant) -> None:
    intent.async_register(hass, LogMedicine())
    intent.async_register(hass, NextDose())
