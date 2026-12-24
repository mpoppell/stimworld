"""What you can do with a mouse: drag tasks in Today and Week, plan the day, and use the Blueprint's column menu."""
import re
from datetime import date, timedelta

from playwright.sync_api import expect

from conftest import api, eventually, open_panel, settle

COVERS = {"Today", "Week", "Planner", "ColumnMenu", "BlueprintTable", "TaskList"}  # what this file checks, for affected.py


def add(server, title: str, **details) -> dict:
    return api(server["base"], "POST", "items", {"title": title, "context": "home", **details})["item"]


def item_now(server, item_id: int) -> dict:
    return next(i for i in api(server["base"], "GET", "state")["items"] if i["id"] == item_id)


def today(server) -> str:
    return api(server["base"], "GET", "state")["today"]


def drag(page, start, end, at: float = 0.5) -> None:
    """Drag from the middle of one element to a point down another, moving the way a hand does."""
    start.scroll_into_view_if_needed()
    a, b = start.bounding_box(), end.bounding_box()
    page.mouse.move(a["x"] + a["width"] / 2, a["y"] + a["height"] / 2)
    page.mouse.down()
    page.mouse.move(b["x"] + b["width"] / 2, b["y"] + b["height"] * at, steps=12)
    page.wait_for_timeout(100)
    page.mouse.up()


def test_drag_changes_the_order(server, page_at):
    first, second = (add(server, t, planned_day=today(server)) for t in ("Order one", "Order two"))
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    rows = {i["id"]: page.locator(f'#view li[data-id="{i["id"]}"]').first for i in (first, second)}
    shown = lambda: [i for i in page.evaluate("[...document.querySelectorAll('#view li[data-id]')].map(l => +l.dataset.id)") if i in rows]
    before = shown()
    drag(page, rows[before[0]].locator("[data-handle]"), rows[before[1]], at=0.95)
    eventually(lambda: shown() == before[::-1], what="the two tasks to swap")
    page.reload()
    settle(page)
    assert shown() == before[::-1]
    assert page.errors == []


def test_drag_to_another_day_in_week(server, page_at):
    here = date.fromisoformat(today(server))
    there = here + timedelta(days=-1 if here.weekday() == 6 else 1)  # the board shows Monday to Sunday
    task = add(server, "Move me", planned_day=here.isoformat())
    page = page_at("desktop", {"sw.weekdays.both": "all"})
    page.goto(f"{server['base']}#/week")
    settle(page)
    start = page.locator(f'#view [data-zone="day:{here}"] li[data-id="{task["id"]}"]')
    drag(page, start, page.locator(f'#view [data-zone="day:{there}"]'), at=0.6)
    eventually(lambda: item_now(server, task["id"])["planned_day"] == there.isoformat(), what="the task to move day")
    assert page.errors == []


def test_planner_gives_and_takes_a_time(server, page_at):
    task = add(server, "Time me", planned_day=today(server), estimate=30)
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    page.evaluate("document.querySelector('[data-plan]').click()")
    dlg = page.locator("dialog[open]")
    card = dlg.locator(f'li[data-id="{task["id"]}"]')
    expect(card).to_be_visible()
    hours = dlg.locator("[data-hours]")
    hours.scroll_into_view_if_needed()
    card.scroll_into_view_if_needed()
    a, body = card.locator("span").first.bounding_box(), dlg.get_by_label("Your day").bounding_box()
    page.mouse.move(a["x"] + 10, a["y"] + a["height"] / 2)
    page.mouse.down()
    page.mouse.move(body["x"] + body["width"] * 0.8, body["y"] + min(body["height"], 400) / 2, steps=12)
    expect(dlg.locator("[data-preview]")).to_be_visible()
    promised = dlg.locator("[data-preview]").inner_text().split(",")[0]
    page.mouse.up()
    placed = dlg.locator(f'[data-block][data-id="{task["id"]}"]')
    expect(placed).to_contain_text(promised)
    assert item_now(server, task["id"])["planned_time"]
    placed.get_by_role("button", name="Take the time off Time me").click(force=True)
    eventually(lambda: not item_now(server, task["id"])["planned_time"], what="the time to come off")
    assert page.errors == []


def test_column_menu_filters_and_hides(server, page_at):
    page = page_at("desktop", {"sw-bp-mode": "table"})
    page.goto(f"{server['base']}#/blueprint")
    settle(page)
    table = page.locator("#view table")
    thing = lambda name: table.get_by_role("button", name=name, exact=True)
    expect(thing("Drill")).to_be_visible()
    expect(thing("Ladder")).to_be_visible()
    head = lambda name: table.locator("th").get_by_role("button", name=re.compile(name)).first
    head("Name").click()
    menu = page.get_by_role("dialog", name=re.compile("column$"))
    menu.get_by_label("Filter value").fill("dril")
    menu.get_by_role("button", name="Apply").click()
    expect(menu).to_have_count(0)
    expect(thing("Drill")).to_be_visible()
    expect(thing("Ladder")).to_have_count(0)
    head("Supplier").click()
    menu.get_by_role("button", name="Hide").click()
    expect(table.locator("th").filter(has_text="Supplier")).to_have_count(0)
    page.reload()
    settle(page)
    expect(page.locator("#view table th").filter(has_text="Supplier")).to_have_count(0)
    assert page.errors == []


def test_a_finished_task_can_be_undone_from_the_message(server, page_at):
    task = api(server["base"], "POST", "items", {"title": "Undo me"})["item"]
    page = page_at("desktop")
    page.goto(server["base"])
    open_panel(page, task["id"])
    page.locator("#panel").get_by_role("button", name="Complete", exact=True).first.click()
    page.get_by_role("status").get_by_role("button", name="Undo").click()
    eventually(lambda: next(i for i in api(server["base"], "GET", "state")["items"] if i["id"] == task["id"])["status"] == "open",
               what="the task to be open again")


def test_a_change_that_fails_says_why(server, page_at):
    page = page_at("phone")
    page.goto(server["base"])
    page.wait_for_selector("#view li")
    page.route("**/api/context", lambda r: r.fulfill(status=400, json={"detail": "Not right now"}))
    page.keyboard.press("h")
    expect(page.get_by_role("status").filter(has_text="Not right now")).to_be_visible()
    page.errors.clear()  # the browser notes the refused call


def test_light_and_dark_are_remembered(server, page_at):
    page = page_at("desktop")
    page.goto(server["base"])
    page.get_by_role("button", name="Use dark theme").click()
    page.reload()
    expect(page.get_by_role("button", name="Use light theme")).to_be_visible()
    assert page.evaluate("document.documentElement.dataset.theme") == "dark"
