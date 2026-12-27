"""Repeat on a task: the field in the open task, the ↻ note, the next one on completing, Undo, Custom, and tasks that can't repeat."""
from datetime import date, timedelta

import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, check_page, eventually, open_panel, seed, settle, start_server
from test_actions import add, item_now, today

COVERS = {"RepeatField", "TaskSheet", "TaskRow", "repeat", "facts"}


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("repeat"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def open_copies(server, title):
    return [i for i in api(server["base"], "GET", "state")["items"] if i["title"] == title and i["status"] == "open"]


def test_weekly_then_complete_then_undo(server, page_at):
    here = today(server)
    task = add(server, "Put the bins out", planned_day=here)
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/calendar")
    settle(page)
    open_panel(page, task["id"])
    panel = page.locator("#panel")
    panel.get_by_label("Repeat", exact=True).select_option("weekly")
    eventually(lambda: (item_now(server, task["id"]).get("repeat") or {}).get("unit") == "week", what="the rule to be kept")
    weekday = date.fromisoformat(here).strftime("%a")
    expect(panel).to_contain_text(f"Every {weekday}")
    check_page(page, "repeat-sheet")
    page.keyboard.press("Escape")
    expect(page.locator(f'#view li[data-id="{task["id"]}"]')).to_contain_text(f"Every {weekday}")
    page.locator(f'#view li[data-id="{task["id"]}"]').get_by_role("button", name="Complete Put the bins out").click()
    eventually(lambda: len(open_copies(server, "Put the bins out")) == 1, what="the next one")
    [nxt] = open_copies(server, "Put the bins out")
    assert nxt["planned_day"] == str(date.fromisoformat(here) + timedelta(days=7))
    page.get_by_role("status").get_by_role("button", name="Undo").click()
    eventually(lambda: [i["id"] for i in open_copies(server, "Put the bins out")] == [task["id"]], what="undo to take the next one back")
    assert page.errors == []


def test_custom_every_two_weeks_after_done(server, page_at):
    task = add(server, "Clean the filter")
    page = page_at("phone")
    page.goto(f"{server['base']}#/v/calendar")
    settle(page)
    open_panel(page, task["id"])
    panel = page.locator("#panel")
    panel.get_by_label("Repeat", exact=True).select_option("custom")
    panel.get_by_label("Every how many").fill("2")
    eventually(lambda: (item_now(server, task["id"]).get("repeat") or {}).get("every") == 2, what="every 2")
    panel.get_by_role("radiogroup", name="Counting").get_by_role("radio", name="After it's done").click()
    eventually(lambda: (item_now(server, task["id"]).get("repeat") or {}).get("after_done") is True, what="after it's done")
    expect(panel).to_contain_text("2 weeks after done")
    check_page(page, "repeat-custom-phone")


def test_an_asana_task_has_no_repeat(server, page_at):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/calendar")
    settle(page)
    open_panel(page, server["seed"]["asana"]["id"])
    expect(page.locator("#panel").get_by_label("Repeat", exact=True)).to_have_count(0)
