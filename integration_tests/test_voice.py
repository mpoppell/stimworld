"""Voice: Stimworld's task commands in Assist, as fixed sentences for Home Assistant's own matching and as tools for an AI assistant."""
from pathlib import Path

import yaml
from hassil import Intents, recognize
from homeassistant.core import HomeAssistant

from test_stimworld import URL, assist, setup

SENTENCES = Path(__file__).parent / "custom_components" / "stimworld" / "sentences" / "en.yaml"


def heard(text):
    found = recognize(text, Intents.from_dict(yaml.safe_load(SENTENCES.read_text())))
    return (found.intent.name, {k: v.value.strip() for k, v in found.entities.items()}) if found else None


def test_the_fixed_sentences():
    assert heard("what's next") == ("StimworldWhatsNext", {})
    assert heard("what should I do now") == ("StimworldWhatsNext", {})
    assert heard("what's my next task") == ("StimworldWhatsNext", {})
    assert heard("complete the bins") == ("StimworldCompleteTask", {"task": "bins"})
    assert heard("tick off put the bins out") == ("StimworldCompleteTask", {"task": "put the bins out"})
    assert heard("mark the bins as done") == ("StimworldCompleteTask", {"task": "bins"})
    assert heard("I've finished the bins") == ("StimworldCompleteTask", {"task": "bins"})
    assert heard("the bins are done") == ("StimworldCompleteTask", {"task": "bins"})
    assert heard("plan the gutters for Saturday") == ("StimworldPlanTask", {"task": "gutters", "when": "Saturday"})
    assert heard("move the gutters to tomorrow at 10") == ("StimworldPlanTask", {"task": "gutters", "when": "tomorrow at 10"})
    assert heard("put the gutters on Tuesday") == ("StimworldPlanTask", {"task": "gutters", "when": "Tuesday"})
    assert heard("start timing the gutters") == ("StimworldStartTask", {"task": "gutters"})
    assert heard("work on the gutters now") == ("StimworldStartTask", {"task": "gutters"})
    assert heard("move the rest") == ("StimworldMoveRest", {})
    assert heard("reshuffle my day") == ("StimworldMoveRest", {})


def test_device_commands_are_left_to_home_assistant():
    for text in ("start the vacuum", "start the dishwasher", "turn on the kitchen light", "what's the temperature",
                 "add milk to my shopping list", "set the lounge to 50 percent"):
        assert heard(text) is None, text


async def test_each_command_says_what_stimworld_answers(hass: HomeAssistant, aioclient_mock):
    await setup(hass, aioclient_mock)
    aioclient_mock.get(f"{URL}/api/integration/voice/next", json={"speech": "Next up: Put the bins out."})
    aioclient_mock.get(f"{URL}/api/integration/voice/list", json={"speech": "Tomorrow: Clean the gutters."})
    for what in ("complete", "plan", "start", "move-rest"):
        aioclient_mock.post(f"{URL}/api/integration/voice/{what}", json={"speech": f"said {what}"})
    out = lambda r: r.speech["plain"]["speech"]
    assert out(await assist(hass, "StimworldWhatsNext")) == "Next up: Put the bins out."
    assert out(await assist(hass, "StimworldCompleteTask", {"task": "bins"})) == "said complete"
    assert aioclient_mock.mock_calls[-1][2] == {"task": "bins"}
    assert out(await assist(hass, "StimworldPlanTask", {"task": "gutters", "when": "Saturday"})) == "said plan"
    assert aioclient_mock.mock_calls[-1][2] == {"task": "gutters", "when": "Saturday"}
    assert out(await assist(hass, "StimworldStartTask", {"task": "gutters"})) == "said start"
    assert out(await assist(hass, "StimworldMoveRest")) == "said move-rest"
    assert out(await assist(hass, "StimworldListTasks", {"day": "tomorrow"})) == "Tomorrow: Clean the gutters."
    assert str(aioclient_mock.mock_calls[-1][1]).endswith("day=tomorrow")


async def test_setup_puts_the_sentences_where_assist_finds_them(hass: HomeAssistant, aioclient_mock):
    await setup(hass, aioclient_mock)
    placed = Path(hass.config.path("custom_sentences", "en", "stimworld.yaml"))
    assert placed.read_text() == SENTENCES.read_text()
