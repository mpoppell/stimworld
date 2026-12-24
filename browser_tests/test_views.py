import re

import pytest
from playwright.sync_api import expect

from conftest import api, check_page, eventually, open_panel, settle

VIEWS = ["today", "week", "streams", "blueprint:tree", "blueprint:table", "blueprint:map", "settings"]
WIDTHS = ["phone", "desktop"]


@pytest.mark.parametrize("width", WIDTHS)
@pytest.mark.parametrize("view", VIEWS)
def test_view_is_clean(server, page_at, width, view):
    route, _, mode = view.partition(":")
    page = page_at(width, {"sw-bp-mode": mode} if mode else None)
    page.goto(f"{server['base']}#/{route}")
    settle(page)
    check_page(page, view.replace(":", "-"))


@pytest.mark.parametrize("width", WIDTHS)
def test_open_task_panel_is_clean(server, page_at, width):
    page = page_at(width)
    page.goto(f"{server['base']}#/today")
    settle(page)
    open_panel(page, server['seed']['asana']['id'])
    page.locator("#panel").get_by_text("Notes / Next Steps").first.wait_for()
    page.wait_for_timeout(300)
    check_page(page, "task-panel")


@pytest.mark.parametrize("width", WIDTHS)
def test_landfall_loads(server, page_at, width):
    page = page_at(width)
    page.goto(f"{server['base']}landfall")
    page.wait_for_timeout(2500)
    check_page(page, "landfall", text=False, width=False)


def test_add_edit_complete(server, page_at):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    page.fill("#quick-input", "Buy bulbs #chores today")
    page.press("#quick-input", "Enter")
    item = eventually(lambda: next((i for i in api(server["base"], "GET", "state")["items"]
                                    if i["title"] == "Buy bulbs"), None), what="the new task")
    open_panel(page, item['id'])
    title = page.locator("#panel input[maxlength='300']").first
    title.fill("Buy LED bulbs")
    expect(page.locator("#panel").get_by_role("status")).to_contain_text("Saved", timeout=5000)
    titles = {i["id"]: i["title"] for i in api(server["base"], "GET", "state")["items"]}
    assert titles[item["id"]] == "Buy LED bulbs"
    page.get_by_role("button", name=re.compile(r"^Complete$")).first.click()
    eventually(lambda: next(i for i in api(server["base"], "GET", "state")["items"]
                            if i["id"] == item["id"])["status"] == "done", what="the task to be done")
    check_page(page, "after-complete", width=False)
