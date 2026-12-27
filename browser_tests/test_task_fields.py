"""Fields of your own on tasks: added from the open task, filled in there, and shown and changed as columns of the task table."""
import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, check_page, eventually, open_panel, seed, settle, start_server
from test_actions import add, item_now, today

COVERS = {"TaskFields", "TableFields", "TaskSheet", "TaskTable", "ColumnMenu", "task-fields", "task-cells", "task-table", "table-fields"}


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("task-fields"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def own(server):
    return [f["label"] for f in api(server["base"], "GET", "state")["task_fields"]]


@pytest.mark.parametrize("width", ["desktop", "phone"])
def test_add_a_field_and_fill_it_in(server, page_at, width):
    task = add(server, f"Quote the deck ({width})", planned_day=today(server))
    page = page_at(width)
    page.goto(f"{server['base']}#/v/calendar")
    settle(page)
    open_panel(page, task["id"])
    panel = page.locator("#panel")
    label = f"Cost {width}"
    panel.get_by_role("button", name="Add a field" if not own(server) else "Change fields").click()
    dialog = page.get_by_role("dialog", name="Fields")
    dialog.get_by_label("Name").fill(label)
    dialog.get_by_label("Type").select_option("number")
    dialog.get_by_role("button", name="Add field").click()
    eventually(lambda: label in own(server), what="the field made")
    dialog.get_by_role("button", name="Close").click()
    box = panel.get_by_label(label)
    box.fill("1250")
    box.press("Enter")
    key = next(f["key"] for f in api(server["base"], "GET", "state")["task_fields"] if f["label"] == label)
    eventually(lambda: item_now(server, task["id"]).get("fields", {}).get(key) == 1250, what="the value saved")
    expect(panel).to_contain_text("filled in")
    check_page(page, f"task-fields-{width}")
    assert page.errors == []


def test_a_field_is_a_column_of_the_table(server, page_at):
    field = api(server["base"], "POST", "task-fields", {"label": "Stage", "type": "select", "choices": "Asked, Quoted, Booked"})["field"]
    task = add(server, "Book the sparky", planned_day=today(server))
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/table")
    settle(page)
    expect(page.get_by_role("columnheader", name="Stage")).to_be_visible()
    page.get_by_label("Stage of Book the sparky").select_option("Quoted")
    eventually(lambda: item_now(server, task["id"]).get("fields", {}).get(field["key"]) == "Quoted", what="the choice saved")
    assert page.errors == []
