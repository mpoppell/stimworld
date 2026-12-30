"""Where notifications go: browsers (on unless switched off), the phone for chosen sides, streams and tasks, and how to add
a browser when there's none. Home Assistant's lists are stood in for: the page asks, and these answer."""
import re

from conftest import api, eventually, open_panel, settle
from playwright.sync_api import Page, expect

COVERS = {"NotificationsCard", "TaskMore", "HealthReminders"}  # what this file checks, for affected.py

PHONE = "notify.mobile_app_pixel"
BROWSER = {"entity_id": "notify.work_laptop", "name": "Work laptop"}


def open_card(page: Page, server: dict, browsers: list[dict]) -> None:
    page.route("**/api/ha/options", lambda route: route.fulfill(json={"notify": [PHONE], "browsers": browsers}))
    page.goto(f"{server['base']}#/settings")
    settle(page)
    page.locator("#card-notifications").get_by_role("button").first.click()


def saved(server: dict) -> dict:
    return api(server["base"], "GET", "state")["settings"]


def test_the_card_lists_browsers_and_phone_choices(server, page_at):
    page = page_at("desktop")
    open_card(page, server, [BROWSER])
    card = page.locator("#card-notifications")
    card.get_by_role("switch", name="Work laptop").click()
    eventually(lambda: saved(server)["notify_browsers_off"] == ["notify.work_laptop"], what="the browser off")
    card.get_by_role("group", name="Also send to my phone for").get_by_role("button", name="Work", exact=True).click()
    eventually(lambda: saved(server)["phone_for"]["work"] is True, what="Work to the phone")
    expect(card).to_contain_text("Nothing can get notifications")  # the browser is off and no phone is chosen
    card.get_by_role("button", name="pixel").click()
    eventually(lambda: saved(server)["notify_targets"] == [PHONE], what="the phone")
    expect(card).not_to_contain_text("Nothing can get notifications")
    card.get_by_role("switch", name="Work laptop").click()
    card.get_by_role("button", name="pixel").click()
    card.get_by_role("group", name="Also send to my phone for").get_by_role("button", name="Work", exact=True).click()
    eventually(lambda: saved(server)["notify_browsers_off"] == [] and saved(server)["notify_targets"] == []
               and saved(server)["phone_for"]["work"] is False, what="back as it was")
    assert page.errors == []


def test_no_browsers_says_how_to_add_one(server, page_at):
    page = page_at("phone")
    open_card(page, server, [])
    card = page.locator("#card-notifications")
    expect(card).to_contain_text("No browsers yet")
    expect(card.get_by_role("link", name=re.compile("HTML5"))).to_have_attribute("href", re.compile(r"/config/integrations/dashboard/add\?domain=html5$"))
    expect(card.get_by_role("link", name=re.compile("profile"))).to_have_attribute("href", re.compile(r"/profile$"))
    assert page.errors == []


def test_a_task_can_go_to_the_phone(server, page_at):
    page = page_at("desktop")
    item = api(server["base"], "POST", "items", {"title": "Call the plumber", "context": "home"})["item"]
    page.goto(server["base"])
    settle(page)
    open_panel(page, item["id"])
    page.locator("summary", has_text="More details").click()
    page.get_by_role("switch", name="Send to my phone").click()
    state = lambda: next(i for i in api(server["base"], "GET", "state")["items"] if i["id"] == item["id"])
    eventually(lambda: state()["phone"] is True, what="the task to the phone")
    page.get_by_role("switch", name="Send to my phone").click()
    eventually(lambda: state()["phone"] is False, what="and off again")
    assert page.errors == []
