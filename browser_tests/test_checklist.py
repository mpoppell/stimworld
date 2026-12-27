"""A checklist inside a task: adding, ticking, rewording and removing steps, the note on its row, and completing when every step is done."""
import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, check_page, eventually, open_panel, seed, settle, start_server
from test_actions import add, item_now, today

COVERS = {"Checklist", "TaskSheet", "TaskRow", "checklist", "facts"}


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("checklist"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def steps(server, task):
    return [(s["text"], s["done"]) for s in item_now(server, task["id"])["checklist"]]


@pytest.mark.parametrize("width", ["desktop", "phone"])
def test_steps_in_a_task(server, page_at, width):
    task = add(server, f"Pack for the trip ({width})", planned_day=today(server))
    page = page_at(width)
    page.goto(f"{server['base']}#/v/calendar")
    settle(page)
    open_panel(page, task["id"])
    panel = page.locator("#panel")
    box = panel.get_by_label("Add a step")
    for text in ("Passport", "Chargers", "Sunscreen"):
        box.fill(text)
        box.press("Enter")
    eventually(lambda: steps(server, task) == [("Passport", False), ("Chargers", False), ("Sunscreen", False)], what="three steps")
    panel.get_by_label("Tick Passport").check()
    eventually(lambda: steps(server, task)[0] == ("Passport", True), what="Passport ticked")
    step = panel.get_by_label("Step").nth(1)
    step.fill("Phone chargers")
    step.press("Enter")
    eventually(lambda: steps(server, task)[1][0] == "Phone chargers", what="the step reworded")
    panel.get_by_role("button", name="Remove Sunscreen").click()
    eventually(lambda: len(steps(server, task)) == 2, what="the step removed")
    expect(panel).to_contain_text("1 of 2")
    check_page(page, f"checklist-{width}")
    panel.get_by_label("Tick Phone chargers").check()
    page.get_by_role("status").get_by_role("button", name="Complete it").click()
    eventually(lambda: item_now(server, task["id"])["status"] == "done", what="the task done")
    assert page.errors == []


def test_the_row_says_how_far_along(server, page_at):
    task = add(server, "Clean the car", planned_day=today(server))
    api(server["base"], "PATCH", f"items/{task['id']}", {"checklist": [{"text": "Vacuum", "done": True}, {"text": "Wash"}]})
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/calendar")
    settle(page)
    expect(page.locator(f'#view li[data-id="{task["id"]}"]')).to_contain_text("1 of 2")
