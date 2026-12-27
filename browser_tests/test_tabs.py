"""The tab row: Calendar, Board, Table and Blueprint, views you make with +, their changes, and their addresses."""
import re

import pytest
from playwright.sync_api import expect

from conftest import api, check_page, eventually, settle

COVERS = {"TabBar", "DaySwitch", "ViewFilter", "List", "Navigation", "App", "route", "tabs", "address", "view-match"}
EM = {"X-Remote-User-Id": "u-em", "X-Remote-User-Display-Name": "Em"}
POPS = {"X-Remote-User-Id": "u-pops", "X-Remote-User-Display-Name": "Pops"}


def views(server, headers=None):
    return api(server["base"], "GET", "state", headers=headers)["views"]


@pytest.fixture
def tidy(server):
    """Views made by a check are deleted afterwards, and the built-ins reset, as the server is shared."""
    yield
    for v in views(server):
        api(server["base"], "DELETE", f"views/{v['id']}")


def row(page):
    return page.get_by_role("tablist", name="View tabs")


def tab(page, name):
    return row(page).get_by_role("tab", name=re.compile(rf"^{re.escape(name)}"))


def test_tabs_and_plus(server, page_at, tidy):
    page = page_at("desktop")
    page.context.grant_permissions(["clipboard-read", "clipboard-write"])
    page.goto(f"{server['base']}#/v/calendar")
    settle(page)
    expect(row(page).get_by_role("tab")).to_have_text(["Calendar", "Board", "Table", "Blueprint", re.compile("^Inbox")])
    page.get_by_role("button", name="New view").click()
    page.get_by_role("dialog", name="New view").get_by_role("button", name="Table").first.click()
    expect(tab(page, "Table 2")).to_have_attribute("aria-current", "page")
    page.get_by_role("combobox", name="Group by").select_option("col:planned")
    expect(tab(page, "Table 2").get_by_title("Changed, not saved")).to_be_visible()
    eventually(lambda: "group=col%3Aplanned" in page.url, what="the address to hold the grouping")
    page.get_by_role("button", name="Save", exact=True).click()
    expect(tab(page, "Table 2").get_by_title("Changed, not saved")).to_have_count(0)
    made = next(v for v in views(server) if v["name"] == "Table 2")
    assert made["setup"]["table"]["group"] == "col:planned"
    page.reload()
    settle(page)
    expect(tab(page, "Table 2")).to_have_attribute("aria-current", "page")
    expect(page.get_by_role("combobox", name="Group by")).to_have_value("col:planned")
    page.once("dialog", lambda d: d.accept("By plan"))
    page.get_by_role("button", name="Table 2 options").click()
    page.get_by_role("dialog", name="Table 2 options").get_by_role("button", name="Rename").click()
    expect(tab(page, "By plan")).to_be_visible()
    page.get_by_role("button", name="By plan options").click()
    page.get_by_role("dialog", name="By plan options").get_by_role("button", name="Copy link").click()
    expect(page.get_by_text("Link copied")).to_be_visible()
    assert page.evaluate("navigator.clipboard.readText()").endswith(f"#/v/{made['id']}")
    check_page(page, "tabs-made")


def test_a_bookmark_opens_the_view_with_its_changes(server, page_at, tidy):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/table?group=col:importance&q=fence")
    settle(page)
    expect(tab(page, "Table")).to_have_attribute("aria-current", "page")
    expect(page.get_by_role("combobox", name="Group by")).to_have_value("col:importance")
    expect(page.get_by_role("rowheader", name="Paint the fence")).to_be_visible()
    expect(page.get_by_role("rowheader", name="Fix checkout bug")).to_have_count(0)
    expect(tab(page, "Table").get_by_title("Changed, not saved")).to_be_visible()


def test_old_addresses_still_work(server, page_at):
    page = page_at("desktop")
    for old, now in [("#/today", "calendar"), ("#/week", "calendar"), ("#/streams", "board"), ("#/blueprint", "blueprint")]:
        page.goto(f"{server['base']}{old}")
        settle(page)
        assert f"#/v/{now}" in page.url, (old, page.url)
        expect(row(page).get_by_role("tab", selected=True)).to_have_text(re.compile(now, re.I))


def test_deleting_the_tab_youre_on_goes_to_calendar(server, page_at, tidy):
    made = api(server["base"], "POST", "views", {"type": "list", "name": "Soon gone"})["view"]
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/{made['id']}")
    settle(page)
    page.once("dialog", lambda d: d.accept())
    page.get_by_role("button", name="Soon gone options").click()
    page.get_by_role("dialog", name="Soon gone options").get_by_role("button", name="Delete").click()
    expect(tab(page, "Calendar")).to_have_attribute("aria-current", "page")
    expect(tab(page, "Soon gone")).to_have_count(0)
    expect(page.locator("#view")).to_contain_text("Focus")  # the calendar's day, not the deleted list
    assert "#/v/calendar" in page.url


def test_a_built_in_tab_resets(server, page_at, tidy):
    api(server["base"], "PATCH", "views/board", {"name": "My board"})
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/board")
    settle(page)
    page.get_by_role("button", name="My board options").click()
    menu = page.get_by_role("dialog", name="My board options")
    expect(menu.get_by_role("button", name="Delete")).to_have_count(0)
    menu.get_by_role("button", name="Reset view").click()
    expect(tab(page, "Board")).to_have_attribute("aria-current", "page")


def test_switching_keeps_unsaved_changes(server, page_at, tidy):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/table")
    settle(page)
    page.get_by_role("combobox", name="Group by").select_option("col:importance")
    tab(page, "Board").click()
    expect(tab(page, "Board")).to_have_attribute("aria-current", "page")
    expect(tab(page, "Table").get_by_title("Changed, not saved")).to_be_visible()
    tab(page, "Table").click()
    expect(page.get_by_role("combobox", name="Group by")).to_have_value("col:importance")
    page.get_by_role("button", name="Discard").click()
    expect(page.get_by_role("combobox", name="Group by")).to_have_value("col:streams")


def test_filter_on_board(server, page_at, tidy):
    api(server["base"], "POST", "context", {"context": "both"})
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/board")
    settle(page)
    expect(page.locator("#view").get_by_text("Paint the fence").first).to_be_visible()
    page.get_by_role("button", name="Filter", exact=True).click()
    page.get_by_role("dialog", name="Filter by").get_by_role("button", name="From").click()
    menu = page.get_by_role("dialog").last
    menu.get_by_role("checkbox", name="Asana").check()
    menu.get_by_role("button", name="Apply").click()
    expect(page.get_by_role("button", name=re.compile("From is any of Asana"))).to_be_visible()
    expect(page.locator("#view").get_by_text("Fix checkout bug").first).to_be_visible()
    expect(page.locator("#view").get_by_text("Paint the fence")).to_have_count(0)
    check_page(page, "board-filtered")


def test_an_assigned_account_gets_calendar_and_blueprint(server, page_at):
    for who in (POPS, EM):
        api(server["base"], "GET", "state", headers=who)
    api(server["base"], "PATCH", "accounts/u-em", {"level": "assigned"}, headers=POPS)
    page = page_at("desktop", headers=EM)
    page.goto(f"{server['base']}#/v/table")
    settle(page)
    expect(row(page).get_by_role("tab")).to_have_text(["Calendar", "Blueprint"])
    expect(tab(page, "Calendar")).to_have_attribute("aria-current", "page")
    expect(page.get_by_role("button", name="New view")).to_have_count(0)
    expect(page.get_by_role("button", name="Save", exact=True)).to_have_count(0)


def test_day_and_week(server, page_at):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/calendar")
    settle(page)
    switch = page.get_by_role("radiogroup", name="Calendar shows")
    switch.get_by_role("radio", name="Week").click()
    eventually(lambda: "#/v/calendar/week/" in page.url, what="the week's address")
    switch.get_by_role("radio", name="Day").click()
    eventually(lambda: "#/v/calendar/day/" in page.url, what="the day's address")


def test_on_a_phone(server, page_at, tidy):
    for name in ("Garden", "Errands", "Due soon"):
        api(server["base"], "POST", "views", {"type": "list", "name": name})
    last = views(server)[-1]
    page = page_at("phone")
    page.goto(f"{server['base']}#/v/{last['id']}")
    settle(page)
    current = tab(page, last["name"])
    expect(current).to_be_in_viewport()
    page.get_by_role("button", name="New view").scroll_into_view_if_needed()
    expect(page.get_by_role("button", name="New view")).to_be_in_viewport()
    check_page(page, "tabs-phone")
    page.goto(f"{server['base']}#/v/calendar")
    settle(page)
    check_page(page, "tabs-phone-calendar")
