"""Week: whole weeks or work days, moving between weeks, planning by dragging, adding on a day, and one day at a time."""
import re
from datetime import date, timedelta

import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, check_page, eventually, seed, settle, start_server
from test_actions import add, drag, item_now, today
from test_lists import ids_in, task_row

COVERS = {"Week", "Day", "Today", "WeekDay", "DayColumn", "DayTimeline", "AddHere", "AnyDay"}  # what this file checks, for affected.py

ALL_DAYS = {"sw.weekdays.both": "all"}


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("week"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def monday_of(iso: str) -> date:
    day = date.fromisoformat(iso)
    return day - timedelta(days=day.weekday())


def neighbour(iso: str) -> str:
    """A later day: tomorrow, which on a Sunday is next week. (A day gone by would carry its tasks to today.)"""
    return str(date.fromisoformat(iso) + timedelta(days=1))


def open_week(page, server, day: str = "") -> None:
    if page.viewport_size["width"] > 600:
        page.set_viewport_size({"width": 1700, "height": 2000})
    page.goto(f"{server['base']}#/week{'/' + day if day else ''}")
    settle(page)


def day_zones(page) -> list[str]:
    return page.evaluate("[...document.querySelectorAll('#view [data-zone^=\"day:\"]')].map(z => z.dataset.zone.slice(4))")


def test_work_days_or_the_whole_week(server, page_at):
    monday = monday_of(today(server))
    saturday = monday + timedelta(days=5)
    add(server, "On the weekend", planned_day=str(saturday if str(saturday) >= today(server) else monday + timedelta(days=6)))
    page = page_at("desktop", {"sw.weekdays.both": "work"})
    open_week(page, server)
    assert day_zones(page) == [str(monday + timedelta(days=n)) for n in range(5)]
    expect(page.locator("#view")).to_contain_text(re.compile(r"\d+ tasks? on S"))  # on a weekend, today's tasks are there too
    page.get_by_role("button", name="Show all week").click()
    assert day_zones(page) == [str(monday + timedelta(days=n)) for n in range(7)]
    assert page.evaluate("localStorage.getItem('sw.weekdays.both')") == "all"
    page.locator("#view").get_by_text("Work days", exact=True).click()
    assert len(day_zones(page)) == 5
    assert page.errors == []


def test_moving_between_weeks(server, page_at):
    monday = monday_of(today(server))
    page = page_at("desktop", ALL_DAYS)
    open_week(page, server)
    title = page.locator("#view h2")
    expect(title).to_have_text("This week")
    expect(page.locator("#view").get_by_role("button", name="Today", exact=True)).to_have_count(0)
    page.get_by_role("button", name="Next week").click()
    expect(title).to_have_text("Next week")
    assert day_zones(page)[0] == str(monday + timedelta(days=7))
    page.locator("#view").get_by_role("button", name="Today", exact=True).click()
    expect(title).to_have_text("This week")
    page.get_by_role("button", name="Previous week").click()
    expect(title).to_have_text("Last week")
    expect(page.locator("#view").get_by_role("button", name=re.compile("^Add on "))).to_have_count(0)  # days gone by
    assert page.errors == []


def test_dragging_to_any_day_and_back_off_the_plan(server, page_at):
    task = add(server, "Some day soon", planned_day=today(server))
    monday = str(monday_of(today(server)))
    page = page_at("desktop", ALL_DAYS)
    open_week(page, server)
    drag(page, task_row(page, task), page.locator(f'#view [data-zone="week:{monday}"]'))
    eventually(lambda: item_now(server, task["id"])["planned_week"] == monday, what="the task to be for any day this week")
    eventually(lambda: task["id"] in ids_in(page, f"week:{monday}"), what="it to show there")
    expect(page.get_by_role("status").filter(has_text="Planned Some day soon")).to_be_visible()  # saved and drawn again, so the row won't be swapped while it's being picked up
    drag(page, task_row(page, task), page.locator('#view [data-zone="unplanned"]'), at=0.8)
    eventually(lambda: not item_now(server, task["id"])["planned_week"], what="the task to leave the plan")
    eventually(lambda: task["id"] in ids_in(page, "unplanned"), what="it to show under Not planned yet")
    assert page.errors == []


def test_adding_a_few_tasks_on_a_day(server, page_at):
    day = str(date.fromisoformat(today(server)) + timedelta(days=7 - date.fromisoformat(today(server)).weekday()))  # next Monday
    page = page_at("desktop", ALL_DAYS)
    open_week(page, server)
    page.get_by_role("button", name="Next week").click()
    column = page.locator(f'#view [data-zone="day:{day}"]')
    column.get_by_role("button", name=re.compile("^Add on ")).click()
    box = column.locator("input")
    expect(box).to_be_focused()
    for title in ("First of two", "Second of two"):
        box.fill(title)
        page.keyboard.press("Enter")
        expect(column.locator("li[data-id]").filter(has_text=title)).to_be_visible()
        expect(box).to_be_focused()
        expect(box).to_have_value("")
    page.keyboard.press("Escape")
    expect(box).to_have_count(0)
    column.get_by_role("button", name=re.compile("^Add on ")).click()
    expect(box).to_be_focused()
    page.locator("#view h2").click()  # leaving the box puts it away
    expect(box).to_have_count(0)
    assert page.errors == []


def test_one_day(server, page_at):
    here, other = today(server), neighbour(today(server))
    task = add(server, "Only that day", planned_day=other)
    page = page_at("desktop", ALL_DAYS)
    page.goto(f"{server['base']}#/v/calendar/week/{monday_of(other)}")
    settle(page)
    page.locator(f'#view [data-zone="day:{other}"] button[title^="Open "]').click()
    page.wait_for_url(f"**/#/v/calendar/day/{other}")
    settle(page)
    assert day_zones(page) == [other]
    assert task["id"] in ids_in(page, f"day:{other}")
    expect(page.locator("#view")).to_contain_text("Schedule")
    away, back = ("Next day", "Previous day") if other > here else ("Previous day", "Next day")  # away from today, whose day is the Today page
    page.get_by_role("button", name=away).click()
    page.wait_for_url(f"**/#/v/calendar/day/{date.fromisoformat(other) + timedelta(days=1 if other > here else -1)}")
    page.get_by_role("button", name=back).click()
    page.wait_for_url(f"**/#/v/calendar/day/{other}")
    page.locator("#view").get_by_role("button", name="Today", exact=True).click()
    page.wait_for_url(f"**/#/v/calendar/day/{here}")  # today's day is the Today page
    expect(page.get_by_role("radiogroup", name="Calendar shows").get_by_role("radio", name="Day")).to_be_checked()
    page.get_by_role("radiogroup", name="Calendar shows").get_by_role("radio", name="Week").click()
    page.wait_for_url("**/#/v/calendar/week/**")
    expect(page.locator("#view h2")).to_have_text("This week")
    assert page.errors == []


@pytest.mark.parametrize("width", ["desktop", "phone"])
def test_one_day_page_for_every_day(server, page_at, width):
    here = today(server)
    page = page_at(width)
    page.goto(f"{server['base']}#/v/calendar/day/{here}")
    settle(page)
    view = page.locator("#view")
    expect(view.get_by_role("heading", name="Focus")).to_be_visible()
    expect(view.get_by_role("button", name="Today", exact=True)).to_have_count(0)
    check_page(page, "day-today", width=True)
    view.get_by_role("button", name="Next day").click()
    page.wait_for_url(f"**/#/v/calendar/day/{date.fromisoformat(here) + timedelta(days=1)}")
    expect(view.get_by_role("heading", name=re.compile(r"^Planned"))).to_be_visible()
    expect(view.get_by_role("heading", name="Focus")).to_have_count(0)
    expect(page.get_by_role("radiogroup", name="Calendar shows").get_by_role("radio", name="Day")).to_be_checked()
    check_page(page, "day-tomorrow", width=True)
    view.get_by_role("button", name="Today", exact=True).click()
    page.wait_for_url(f"**/#/v/calendar/day/{here}")
    expect(view.get_by_role("heading", name="Focus")).to_be_visible()
    view.get_by_role("button", name="Previous day").click()
    expect(view.get_by_role("heading", name=re.compile(r"^Planned"))).to_be_visible()
    assert page.errors == []


def test_a_phone_shows_a_day_at_a_time(server, page_at):
    here, other = today(server), neighbour(today(server))
    if monday_of(other) != monday_of(here):
        pytest.skip("on a Sunday no later day is in this week")
    task = add(server, "Another day", planned_day=other)
    page = page_at("phone", ALL_DAYS)
    open_week(page, server)
    tab = page.locator(f'#view [role="tab"][data-zone="day:{here}"]')
    expect(page.locator("#view").get_by_role("tab")).to_have_count(7)
    expect(tab).to_have_attribute("aria-selected", "true")
    expect(task_row(page, task)).to_have_count(0)
    page.locator(f'#view [role="tab"][data-zone="day:{other}"]').click()
    expect(task_row(page, task)).to_be_visible()
    page.locator(f'#view section[data-zone="day:{other}"]:not([role="tab"])').evaluate("""(day, dx) => {
      const send = (type, at) => day.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: "touch", clientX: at, clientY: 300 }));
      send("pointerdown", 200); send("pointerup", 200 + dx);
    }""", 120 if other > here else -120)
    expect(tab).to_have_attribute("aria-selected", "true")
    expect(task_row(page, task)).to_have_count(0)
    assert page.errors == []


def test_swiping_past_the_end_of_the_week(server, page_at):
    page = page_at("phone", ALL_DAYS)
    open_week(page, server)
    page.get_by_role("tab").last.click()
    page.locator('#view section[data-zone^="day:"]:not([role="tab"])').evaluate("""day => {
      const send = (type, at) => day.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, pointerType: "touch", clientX: at, clientY: 300 }));
      send("pointerdown", 200); send("pointerup", 80);
    }""")
    expect(page.locator("#view h2")).to_have_text("Next week")
    assert page.errors == []


def test_rows_stay_inside_their_day_with_all_seven_days(server, page_at):
    day = today(server)
    for title in ("Evening dose with a longer name", "Light bulbs"):
        add(server, title, planned_day=day, link="https://example.com/x")
    page = page_at("desktop", {"sw.weekdays.both": "all"})
    page.set_viewport_size({"width": 1280, "height": 1200})
    page.goto(f"{server['base']}#/week")
    settle(page)
    column = page.locator(f'#view [data-zone="day:{day}"]')
    edge = column.bounding_box()
    for row in column.locator("li[data-id]").all():
        box = row.bounding_box()
        assert box["x"] + box["width"] <= edge["x"] + edge["width"] + 1, (row.inner_text(), box, edge)
    row = column.locator("li[data-id]").first
    row.hover()
    expect(row.get_by_role("button").filter(has=page.locator("svg")).first).to_be_visible()  # its buttons come with a hover
    assert page.errors == []
