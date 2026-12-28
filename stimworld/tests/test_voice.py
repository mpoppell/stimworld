"""Voice through Home Assistant Assist: what's next, complete, plan, start timing, move the rest and a list for the assistant.
Anyone in the house may ask, as with Home Assistant's to-do lists, so a Health task never comes up."""
from .test_blocks import block, setup
from .test_health_card import integration


def say(app, what, body=None):
    c = integration(app)
    r = c.get(f"/api/integration/voice/{what}", params=body or {}) if what in ("next", "list") else c.post(f"/api/integration/voice/{what}", json=body or {})
    assert r.status_code == 200, r.text
    return r.json()["speech"]


def task(engine, title, **kw):
    return engine.work.create_item({"title": title, "streams": ["chores"], **kw})["id"]


def test_whats_next_gives_the_block_then_falls_back_to_focus_and_today(app, engine, clock):
    setup(engine)
    assert say(app, "next") == "Nothing is planned for today."
    t = task(engine, "Put the bins out", planned_day="2026-12-07")
    assert say(app, "next") == "Next up: Put the bins out."
    block(engine, "Sand the deck", "14:00", stream="chores")
    assert say(app, "next") == "Next: Sand the deck at 2 pm."
    engine.work.update_item(t, {"planned_time": "10:30"})
    assert say(app, "next") == "Next: Put the bins out at 10:30 am, then Sand the deck at 2 pm."


def test_complete_finds_the_task_or_asks_which(app, engine):
    a, b = task(engine, "Clean the gutters"), task(engine, "Clean the back gutters")
    bins = task(engine, "Put the bins out")
    assert say(app, "complete", {"task": "the bins"}) == "Done: Put the bins out."
    assert engine.work.item(bins)["status"] == "done"
    assert say(app, "complete", {"task": "gutters"}) == "Which one: Clean the gutters or Clean the back gutters?"
    assert engine.work.item(a)["status"] == "open"
    assert say(app, "complete", {"task": "walk the dog"}) == "I couldn't find a task called walk the dog."


def test_plan_sets_the_day_and_time_and_says_the_date(app, engine):
    g = task(engine, "Clean the gutters")
    assert say(app, "plan", {"task": "the gutters", "when": "Saturday at 10"}) == "Planned Clean the gutters for Saturday 12 December at 10 am."
    i = engine.work.item(g)
    assert (i["planned_day"], i["planned_time"]) == ("2026-12-12", "10:00")
    assert say(app, "plan", {"task": "gutters", "when": "the moon"}) == "I didn't catch when. Try a day like Saturday or tomorrow."
    assert say(app, "plan", {"task": "the fence", "when": "tomorrow"}) == (
        "I couldn't find a task called the fence. Say add the fence to my list to make it.")


def test_start_timing_and_move_the_rest(app, engine, clock):
    setup(engine)
    t = task(engine, "Oil the hinges")
    assert say(app, "start", {"task": "the hinges"}) == "Started a pomodoro on Oil the hinges."
    assert engine.timer.state["item_id"] == t
    run_stop = integration(app).post("/api/integration/timer", json={"action": "stop"})
    assert run_stop.status_code == 200
    assert say(app, "move-rest") == "Nothing to move."
    block(engine, "Sand the deck", "09:00")
    assert say(app, "move-rest") == "Moved 1 task to free time."


def test_the_list_for_the_assistant(app, engine):
    task(engine, "Put the bins out", planned_day="2026-12-07")
    block(engine, "Sand the deck", "14:00", stream="chores")
    task(engine, "Clean the gutters", planned_day="2026-12-08")
    assert say(app, "list") == "Today: Put the bins out; Sand the deck at 2 pm."
    assert say(app, "list", {"day": "tomorrow"}) == "Tomorrow: Clean the gutters."
    assert say(app, "list", {"day": "Wednesday"}) == "Nothing is planned for Wednesday 9 December."


def test_a_health_task_never_comes_up(app, engine, clock):
    setup(engine)
    h = task(engine, "Book the psych", planned_day="2026-12-07")
    engine.db.run("UPDATE items SET health = 1 WHERE id = ?", (h,))
    assert say(app, "next") == "Nothing is planned for today."
    assert say(app, "list") == "Nothing is planned for today."
    assert say(app, "complete", {"task": "book the psych"}) == "I couldn't find a task called book the psych."
    assert say(app, "plan", {"task": "the psych", "when": "tomorrow"}).startswith("I couldn't find")
    assert say(app, "start", {"task": "the psych"}).startswith("I couldn't find")
    assert engine.work.item(h)["status"] == "open" and engine.work.item(h)["planned_day"] == "2026-12-07"


def test_only_the_integration_may_ask(client):
    assert client.get("/api/integration/voice/next").status_code in (401, 403)
