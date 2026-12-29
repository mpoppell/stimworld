"""When things go wrong or go quickly: nothing typed is lost when a save fails, and two quick drags don't upset the page."""
import re
from datetime import date, timedelta

import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, eventually, open_panel, seed, settle, start_server
from test_actions import add, drag, item_now, today

COVERS = {"TaskSheet", "ThingSheet", "Week", "BlueprintTable", "QuickAdd"}  # what this file checks, for affected.py

NOT_NOW = {"status": 400, "json": {"detail": "Not right now"}}


def real_errors(page) -> list:
    """What went wrong, apart from the browser noting the refusals these tests ask for."""
    return [e for e in page.errors if "status of 400" not in e]


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("slips"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def test_dragging_two_neighbours_before_the_first_is_saved(server, page_at):
    now = date.fromisoformat(today(server))
    here = now + timedelta(days=1 if now.weekday() == 6 else 0)  # a day gone by would carry its tasks to today, so on a Sunday use next week
    there = here + timedelta(days=1)
    for title in ("Quick one", "Quick two", "Quick three"):
        add(server, title, planned_day=here.isoformat())
    page = page_at("desktop", {"sw.weekdays.both": "all"})
    page.goto(f"{server['base']}#/v/calendar/week/{here - timedelta(days=here.weekday())}")
    settle(page)
    held = []
    page.route("**/api/**", lambda route: route.continue_() if route.request.method == "GET" else held.append(route))
    zone = page.locator(f'#view [data-zone="day:{there}"]')
    ours = page.locator(f'#view [data-zone="day:{here}"] li[data-id]').evaluate_all("rows => rows.map(r => +r.dataset.id)")[:2]  # side by side, which is what upset it
    for task_id in ours:
        drag(page, page.locator(f'#view li[data-id="{task_id}"]').first, zone, at=0.6)
        page.wait_for_timeout(100)
    assert len(held) == 2
    while held:  # moving to another day asks twice: for the day, then for the order
        held.pop(0).continue_()
        page.wait_for_timeout(300)
        expect(page.get_by_text("Failed to execute")).to_have_count(0)
    expect(zone.locator(f'li[data-id="{ours[0]}"]')).to_have_count(1)
    expect(zone.locator(f'li[data-id="{ours[1]}"]')).to_have_count(1)
    assert {item_now(server, t)["planned_day"] for t in ours} == {there.isoformat()}
    assert page.errors == []


def test_a_note_that_could_not_be_saved_stays(server, page_at):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/blueprint")
    settle(page)
    page.evaluate(f"openThingPanel({server['seed']['drill']['id']})")
    notes = page.locator("#panel").get_by_role("textbox", name="Notes", exact=True)
    held = []
    page.route("**/api/things/*", lambda route: held.append(route))
    notes.fill("Long careful notes")
    notes.blur()
    page.wait_for_timeout(100)
    expect(notes).to_have_value("Long careful notes")  # while it's being saved
    held.pop().fulfill(**NOT_NOW)
    expect(page.get_by_text("Not right now")).to_be_visible()
    expect(notes).to_have_value("Long careful notes")
    page.unroute("**/api/things/*")
    notes.focus()
    notes.blur()  # leaving it again tries again
    eventually(lambda: next(t for t in api(server["base"], "GET", "state")["register"]["things"] if t["id"] == server["seed"]["drill"]["id"])["details"].get("notes") == "Long careful notes", what="the notes to be saved")
    assert real_errors(page) == []


def test_changing_a_box_back_before_the_first_save_returns(server, page_at):
    drill = lambda: next(t for t in api(server["base"], "GET", "state")["register"]["things"] if t["id"] == server["seed"]["drill"]["id"])
    api(server["base"], "PATCH", f"things/{drill()['id']}", {"details": {"supplier": None}})
    page = page_at("desktop", {"sw-bp-mode": "table"})
    page.goto(f"{server['base']}#/blueprint")
    settle(page)
    held = []
    page.route("**/api/things/*", lambda route: held.append(route))
    box = page.get_by_label("Supplier of Drill")
    for text in ("Bunnings", ""):
        box.fill(text)
        box.press("Enter")
        page.wait_for_timeout(100)
    assert len(held) == 2, "the second change wasn't sent"
    for route in held:
        route.continue_()
        page.wait_for_timeout(200)
    expect(box).to_have_value("")
    assert not drill()["details"].get("supplier")
    assert page.errors == []


def test_a_subtask_that_could_not_be_added_stays(server, page_at):
    parent, child = add(server, "Big job"), add(server, "First step")
    api(server["base"], "POST", "links", {"kind": "subtask", "item": child["id"], "target": parent["id"]})
    page = page_at("desktop")
    page.goto(server["base"])
    open_panel(page, parent["id"])
    box = page.locator("#panel").get_by_label("Add a subtask")
    page.route("**/api/items", lambda route: route.fulfill(**NOT_NOW))
    box.fill("Second step")
    box.press("Enter")
    expect(page.get_by_text("Not right now")).to_be_visible()
    expect(box).to_have_value("Second step")
    page.unroute("**/api/items")
    box.press("Enter")
    expect(page.locator("#panel").get_by_role("button", name="Second step").first).to_be_visible()
    expect(box).to_have_value("")
    assert real_errors(page) == []


def test_ctrl_k_opens_and_closes_search(server, page_at):
    page = page_at("desktop")
    page.goto(server["base"])
    settle(page)
    page.keyboard.press("Control+k")
    expect(page.locator("dialog[open]")).to_be_visible()
    page.keyboard.press("Control+k")
    expect(page.locator("dialog[open]")).to_have_count(0)


def test_switching_to_another_window_keeps_a_half_typed_task(server, page_at):
    page = page_at("desktop", {"sw.weekdays.both": "all"})
    page.goto(f"{server['base']}#/week")
    settle(page)
    column = page.locator(f'#view [data-zone="day:{today(server)}"]')
    column.get_by_role("button", name=re.compile("^Add on ")).click()
    box = column.locator("input")
    box.fill("Half typed")
    box.evaluate("el => el.dispatchEvent(new FocusEvent('focusout', {bubbles: true}))")  # the window loses focus, but the box is still the active one
    expect(box).to_have_value("Half typed")


def test_arrow_keys_choose_between_side_by_side_choices(server, page_at):
    page = page_at("desktop", {"sw-bp-mode": "tree"})
    page.goto(f"{server['base']}#/blueprint")
    settle(page)
    page.get_by_role("radio", name="Tree").focus()
    page.keyboard.press("ArrowRight")
    expect(page.get_by_role("radio", name="Table")).to_be_checked()
    expect(page.get_by_role("radio", name="Table")).to_be_focused()
    page.keyboard.press("ArrowLeft")
    expect(page.get_by_role("radio", name="Tree")).to_be_checked()


def test_a_fault_shows_a_way_back_instead_of_nothing(server, page_at):
    page = page_at("desktop")
    page.route("**/api/state*", lambda route: route.fulfill(json={**route.fetch().json(), "items": [None]}))
    page.goto(server["base"])
    expect(page.get_by_text("Stimworld couldn't draw this page")).to_be_visible()
    page.unroute("**/api/state*")
    page.get_by_role("button", name="Reload").click()
    expect(page.locator("#view > *").first).to_be_visible()
    expect(page.get_by_text("Stimworld couldn't draw this page")).to_have_count(0)
