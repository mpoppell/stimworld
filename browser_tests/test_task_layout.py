"""Arranging the open task: the order of its sections and when each shows, for you or for everyone."""
import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, eventually, open_panel, seed, settle, start_server
from test_actions import add, today

COVERS = {"TaskSheet", "ArrangeSections", "task-layout", "Fold"}


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("layout"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def top(locator) -> float:
    return locator.bounding_box()["y"]


@pytest.mark.parametrize("width", ["desktop", "phone"])
def test_arrange_save_and_go_back(server, page_at, width):
    api(server["base"], "DELETE", "task-layout")
    task = add(server, f"Arrange me ({width})", planned_day=today(server))
    page = page_at(width)
    page.goto(f"{server['base']}#/v/calendar")
    settle(page)
    open_panel(page, task["id"])
    panel = page.locator("#panel")
    assert top(panel.get_by_label("Notes")) < top(panel.get_by_label("Planned for"))
    panel.get_by_role("button", name="Arrange the task view").click()
    arrange = panel.get_by_role("region", name="Arrange the task view")
    for _ in range(5):
        arrange.get_by_role("button", name="Move Planned for up").click()
    arrange.get_by_role("radiogroup", name="When Files shows").get_by_role("radio", name="Tucked away").click()
    arrange.get_by_role("radiogroup", name="When Notes shows").get_by_role("radio", name="When filled").click()
    arrange.get_by_role("button", name="Save for me").click()
    expect(arrange).to_have_count(0)  # closes once saved
    assert api(server["base"], "GET", "state")["task_layout"]["mine"][0]["key"] == "planned"
    expect(panel.get_by_label("Planned for")).to_be_visible()
    expect(panel.get_by_label("Notes")).to_be_hidden()  # empty, so folded under More sections
    more = panel.locator("details", has_text="More sections")
    expect(more).to_contain_text("Notes")
    more.locator("summary").click()
    expect(panel.get_by_label("Notes")).to_be_visible()

    panel.get_by_role("button", name="Arrange the task view").click()
    panel.get_by_role("button", name="Use everyone's").click()
    eventually(lambda: api(server["base"], "GET", "state")["task_layout"]["mine"] is None, what="back to everyone's")
    expect(panel.get_by_role("region", name="Arrange the task view")).to_have_count(0)  # closes once it's back
    expect(panel.locator("details", has_text="More sections")).to_have_count(0)
    assert top(panel.get_by_label("Notes")) < top(panel.get_by_label("Planned for"))
    assert page.errors == []


def test_save_for_everyone(server, page_at):
    api(server["base"], "DELETE", "task-layout")
    task = add(server, "Everyone's order", planned_day=today(server))
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/calendar")
    settle(page)
    open_panel(page, task["id"])
    panel = page.locator("#panel")
    panel.get_by_role("button", name="Arrange the task view").click()
    panel.get_by_role("button", name="Move Checklist up").click()
    panel.get_by_role("button", name="Save for everyone").click()
    eventually(lambda: (api(server["base"], "GET", "state")["task_layout"]["everyone"] or [{}])[0].get("key") == "checklist", what="everyone's layout saved")
    assert api(server["base"], "GET", "state")["task_layout"]["mine"] is None
    assert page.errors == []
