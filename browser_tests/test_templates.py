"""Templates: save a task and its subtasks, make them again around a start day, and change or delete one in Settings."""
from datetime import date, timedelta

import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, eventually, open_panel, seed, settle, start_server
from test_actions import add, today

COVERS = {"TaskMore", "UseTemplate", "TemplatesCard", "QuickAdd", "Settings", "templates", "dialogs"}


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("templates"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def titles(server):
    return [i["title"] for i in api(server["base"], "GET", "state")["items"]]


def test_save_make_change_and_delete(server, page_at):
    now = date.fromisoformat(today(server))
    top = add(server, "Move house", planned_day=str(now))
    box = add(server, "Order boxes", planned_day=str(now - timedelta(days=7)))
    api(server["base"], "POST", "links", {"kind": "subtask", "item": box["id"], "target": top["id"]})
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/calendar")
    settle(page)
    open_panel(page, top["id"])
    panel = page.locator("#panel")
    panel.locator("summary", has_text="More details").click()
    panel.get_by_role("button", name="Save as template").click()
    eventually(lambda: [t["name"] for t in api(server["base"], "GET", "state")["templates"]] == ["Move house"], what="the template saved")
    page.keyboard.press("Escape")

    page.get_by_role("button", name="Make from a template").click()
    dialog = page.get_by_role("dialog", name="Make from a template")
    start = now + timedelta(days=30)
    dialog.get_by_label("Start day").fill(str(start))
    expect(dialog.get_by_role("list", name="Tasks it makes")).to_contain_text("Order boxes")
    dialog.get_by_role("button", name="Make 2 tasks").click()
    eventually(lambda: titles(server).count("Move house") == 2 and titles(server).count("Order boxes") == 2, what="the tasks made")
    made = [i for i in api(server["base"], "GET", "state")["items"] if i["title"] == "Order boxes" and i["id"] > box["id"]][0]
    assert made["planned_day"] == str(start - timedelta(days=7))
    expect(page.locator("#panel").get_by_label("Title")).to_have_value("Move house")  # the new top task opens

    page.goto(f"{server['base']}#/settings")
    settle(page)
    page.get_by_text("Templates", exact=True).first.click()
    days = page.get_by_label("Days from the start for Order boxes")
    days.fill("-10")
    days.press("Enter")
    eventually(lambda: api(server["base"], "GET", "state")["templates"][0]["root"]["children"][0]["offset"] == -10, what="the day changed")
    page.once("dialog", lambda d: d.accept())
    page.get_by_role("region", name="Move house").get_by_role("button", name="Delete").click()
    eventually(lambda: api(server["base"], "GET", "state")["templates"] == [], what="the template deleted")
    assert page.errors == []
