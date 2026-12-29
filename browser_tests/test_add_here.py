"""A + in each place adds a task there without dragging: one you already have, or a new one."""
import re
from datetime import date, timedelta

from playwright.sync_api import expect

from conftest import api, eventually, settle
from test_actions import add, item_now, today

COVERS = {"AddHere", "TaskSection", "Today", "DayColumn", "MonthDay", "StreamColumn", "WeekDay", "addhere"}  # for affected.py


def open_box(page, scope, label):
    scope.get_by_role("button", name=label, exact=True).click()
    box = page.get_by_role("combobox", name=label)
    expect(box).to_be_focused()
    return box


def test_focus_plus_puts_an_existing_task_in_focus(server, page_at):
    task = add(server, "Ring the bank about the card", planned_day=None)
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    box = open_box(page, page.locator("#view section[data-zone='focus']"), "Add to Focus")
    box.fill("ring the bank")
    page.get_by_role("option", name="Ring the bank about the card").click()
    eventually(lambda: item_now(server, task["id"])["focus"], what="the task in Focus")
    expect(box).to_be_focused()  # stays for the next one
    page.keyboard.press("Escape")
    expect(box).to_have_count(0)
    assert page.errors == []


def test_focus_plus_makes_a_new_task(server, page_at):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    box = open_box(page, page.locator("#view section[data-zone='focus']"), "Add to Focus")
    box.fill("Brand new focus thing")
    page.keyboard.press("Enter")
    eventually(lambda: any(i["title"] == "Brand new focus thing" and i["focus"] for i in api(server["base"], "GET", "state")["items"]),
               what="a new task in Focus")
    assert page.errors == []


def test_a_week_day_plus_moves_an_existing_task_there(server, page_at):
    day = (date.fromisoformat(today(server)) + timedelta(days=1)).isoformat()
    task = add(server, "Return the library books", planned_day=None)
    page = page_at("desktop", {"sw.weekdays.both": "all"})
    page.goto(f"{server['base']}#/week")
    settle(page)
    column = page.locator(f'#view [data-zone="day:{day}"]')
    column.scroll_into_view_if_needed()
    column.get_by_role("button", name=re.compile("^Add on ")).click()
    box = column.get_by_role("combobox")
    box.fill("library")
    page.keyboard.press("ArrowDown")
    page.keyboard.press("Enter")
    eventually(lambda: item_now(server, task["id"])["planned_day"] == day, what="the task on that day")
    assert page.errors == []


def test_a_stream_plus_adds_an_existing_task_to_it(server, page_at):
    fresh = api(server["base"], "POST", "streams", {"name": "Garden jobs", "context": "home"})
    stream = next(s for s in fresh["streams"] if s["name"] == "Garden jobs")
    add(server, "Mulch the beds", streams=[stream["id"]])  # a stream shows on the Board once it has a task
    task = add(server, "Prune the lemon tree", planned_day=None)
    page = page_at("desktop")
    page.set_viewport_size({"width": 2400, "height": 1000})
    page.goto(f"{server['base']}#/streams")
    settle(page)
    column = page.locator(f'#view [data-zone="stream:{stream["id"]}"]')
    box = open_box(page, column, "Add to Garden jobs")
    box.fill("lemon")
    page.get_by_role("option", name="Prune the lemon tree").click()
    eventually(lambda: stream["id"] in (item_now(server, task["id"]).get("streams") or []), what="the task in the stream")
    assert page.errors == []


def test_escape_closes_only_the_box(server, page_at):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    page.get_by_role("radiogroup", name="Show the day as").get_by_role("radio", name="Plan").click()
    box = open_box(page, page.locator("#view section[data-zone='focus']"), "Add to Focus")
    page.keyboard.press("Escape")
    expect(box).to_have_count(0)
    expect(page.get_by_role("region", name="Planning")).to_be_visible()  # still planning
    assert page.errors == []


def tomorrow(server):
    return (date.fromisoformat(today(server)) + timedelta(days=1)).isoformat()


def test_tapping_the_hours_adds_an_existing_task_at_that_time(server, page_at):
    day = (date.fromisoformat(today(server)) + timedelta(days=3)).isoformat()  # a day other checks leave empty
    task = add(server, "Call the plumber back", planned_day=None)
    page = page_at("desktop")
    page.set_viewport_size({"width": 1400, "height": 1300})
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="Hours").click()
    hours = page.locator(f'[data-zone="time:{day}"]')
    page.set_viewport_size({"width": 1400, "height": max(1300, page.evaluate("document.documentElement.scrollHeight") + 100)})
    box = hours.bounding_box()
    start, end = int(hours.get_attribute("data-from")), int(hours.get_attribute("data-to"))
    page.mouse.click(box["x"] + box["width"] * 0.3, box["y"] + (15 * 60 + 5 - start) / (end - start) * box["height"])
    field = page.get_by_role("combobox", name=re.compile("^Add at "))
    expect(field).to_be_focused()
    field.fill("plumber")
    page.get_by_role("option", name="Call the plumber back").click()
    eventually(lambda: (item_now(server, task["id"])["planned_day"], item_now(server, task["id"])["planned_time"]) == (day, "15:00"),
               what="the task at 3 pm")
    assert page.errors == []


def test_the_list_adds_a_new_task_at_a_chosen_time(server, page_at):
    day = tomorrow(server)
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="List").click()
    schedule = page.get_by_role("region", name="Schedule")
    schedule.get_by_role("button", name="Add at a time", exact=True).click()
    schedule.get_by_label("At", exact=True).fill("16:30")
    field = page.get_by_role("combobox", name="Add at a time")
    field.fill("Pick up the dry cleaning")
    field.press("Enter")
    eventually(lambda: any(i["title"] == "Pick up the dry cleaning" and i["planned_day"] == day and i["planned_time"] == "16:30"
                           for i in api(server["base"], "GET", "state")["items"]), what="the new task at 4:30 pm")
    assert page.errors == []
