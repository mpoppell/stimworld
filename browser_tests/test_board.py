"""The Board: columns by stream, importance or status, dragging between them, and one-click chips that show only what matches."""
import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, eventually, seed, settle, start_server
from test_actions import add, drag, item_now, today

COVERS = {"Streams", "BoardColumn", "board", "drop"}


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("board"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def column(page, name):
    return page.locator("#view").get_by_role("region", name=name, exact=True)


@pytest.mark.parametrize("width", ["desktop", "phone"])
def test_columns_by_status_and_importance_with_chips(server, page_at, width):
    todo = add(server, f"Draft the brief ({width})", importance="high")
    later = add(server, f"Tidy the shed ({width})", importance="low")
    page = page_at(width)
    if width == "desktop":
        page.set_viewport_size({"width": 1500, "height": 1300})  # every column in sight, for dragging between them
    page.goto(f"{server['base']}#/v/board")
    settle(page)
    page.get_by_role("radiogroup", name="Columns").get_by_role("radio", name="Status").click()
    expect(column(page, "To do")).to_contain_text(todo["title"])
    if width == "desktop":  # on a phone the columns stack, and picking many then changing them is the way there
        drag(page, column(page, "To do").locator(f'li[data-id="{todo["id"]}"]'), column(page, "In progress"), at=0.05)
        eventually(lambda: item_now(server, todo["id"])["in_progress"], what="the task to be in progress")
        expect(column(page, "In progress")).to_contain_text(todo["title"])

    chips = page.get_by_role("group", name="Show only")
    chips.get_by_role("button", name="High and above").click()
    expect(page.locator("#view")).not_to_contain_text(later["title"])
    expect(page.locator("#view")).to_contain_text(todo["title"])
    chips.get_by_role("button", name="High and above").click()
    expect(page.locator("#view")).to_contain_text(later["title"])

    page.get_by_role("radiogroup", name="Columns").get_by_role("radio", name="Importance").click()
    expect(column(page, "Low")).to_contain_text(later["title"])
    if width == "desktop":
        drag(page, column(page, "Low").locator(f'li[data-id="{later["id"]}"]'), column(page, "High"), at=0.05)
        eventually(lambda: item_now(server, later["id"])["importance"] == "high", what="the task to be high importance")
    page.get_by_role("radiogroup", name="Columns").get_by_role("radio", name="Stream").click()
    assert page.errors == []
