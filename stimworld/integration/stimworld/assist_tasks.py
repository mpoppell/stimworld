"""Tasks in Assist: what's next, complete, plan, start timing, move the rest, and a day's list for the AI assistant.

Each intent has a description, so an AI assistant can use it as a tool, and fixed sentences (sentences/en.yaml) so
Home Assistant's own matching answers the usual phrasings fast. The app decides what each does and what to say.
Anyone may ask, as with Stimworld's to-do lists, and a Health task never comes up (the app sees to that).
"""

from __future__ import annotations

import filecmp
import shutil
from pathlib import Path

import voluptuous as vol

from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import intent

from .api import StimworldError
from .assist import _api, _say

SENTENCES = Path(__file__).parent / "sentences" / "en.yaml"
OFFLINE = "Stimworld isn't connected right now."


class _Task(intent.IntentHandler):
    """Ask the app, say what it answers."""

    what = ""
    slot_schema: dict = {}
    platforms = None

    async def async_handle(self, intent_obj: intent.Intent) -> intent.IntentResponse:
        api = _api(intent_obj.hass)
        if not api:
            return _say(intent_obj, OFFLINE)
        slots = self.async_validate_slots(intent_obj.slots)
        body = {k: str(v["value"]).strip() for k, v in slots.items() if v.get("value") not in (None, "")}
        try:
            out = await api.voice(self.what, body)
        except StimworldError as err:
            return _say(intent_obj, str(err))
        return _say(intent_obj, out.get("speech") or "Done.")


class WhatsNext(_Task):
    intent_type, what = "StimworldWhatsNext", "next"
    description = "Say what the user's next task is today in Stimworld, their task list for home and work."


class CompleteTask(_Task):
    intent_type, what = "StimworldCompleteTask", "complete"
    description = "Mark one of the user's Stimworld tasks as done. task is its name as the user said it."
    slot_schema = {vol.Required("task"): cv.string}


class PlanTask(_Task):
    intent_type, what = "StimworldPlanTask", "plan"
    description = ("Plan one of the user's Stimworld tasks for a day, and optionally a time. task is its name as said; when is "
                   "the day in plain words, such as 'Saturday', 'tomorrow at 10' or '4 January'.")
    slot_schema = {vol.Required("task"): cv.string, vol.Required("when"): cv.string}


class StartTask(_Task):
    intent_type, what = "StimworldStartTask", "start"
    description = "Start timing one of the user's Stimworld tasks with a pomodoro. task is its name as said."
    slot_schema = {vol.Required("task"): cv.string}


class MoveRest(_Task):
    intent_type, what = "StimworldMoveRest", "move-rest"
    description = "Move the user's timed Stimworld tasks whose time has passed into the next free time today."


class ListTasks(_Task):
    intent_type, what = "StimworldListTasks", "list"
    description = ("List the user's Stimworld tasks planned for a day, with their times. day is in plain words, such as "
                   "'today', 'tomorrow' or 'Saturday'; leave it out for today. Read-only.")
    slot_schema = {vol.Optional("day"): cv.string}


def _place(source: Path, target: Path) -> bool:
    """Copy the sentences where Assist reads them; True if they changed."""
    if target.exists() and filecmp.cmp(source, target, shallow=False):
        return False
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, target)
    return True


async def setup_task_intents(hass: HomeAssistant) -> None:
    for handler in (WhatsNext(), CompleteTask(), PlanTask(), StartTask(), MoveRest(), ListTasks()):
        intent.async_register(hass, handler)
    target = Path(hass.config.path("custom_sentences", "en", "stimworld.yaml"))
    if await hass.async_add_executor_job(_place, SENTENCES, target) and hass.services.has_service("conversation", "reload"):
        await hass.services.async_call("conversation", "reload", {}, blocking=False)
