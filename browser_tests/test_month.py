"""The Calendar's Month: names on days, opening, dragging, more, adding, the days beside the month, week numbers, colour, Unplanned, load and a phone."""
import re
from datetime import date, timedelta

import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, check_page, eventually, seed, settle, start_server
from test_actions import add, drag, item_now, today

COVERS = {"Month", "MonthDay", "TaskList", "TaskRow", "AddOnDay", "DaySwitch", "month"}
ALL_DAYS = {"sw.weekdays.both": "all"}


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("month"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def a_month(server) -> date:
    """The first of a month wholly ahead whose last week runs into the next month, so greyed days follow it."""
    first = date.fromisoformat(today(server)).replace(day=1)
    while True:
        first = (first + timedelta(days=32)).replace(day=1)
        last = (first + timedelta(days=32)).replace(day=1) - timedelta(days=1)
        if last.weekday() != 6:
            return first


def weekday_in(first: date, nth: int) -> str:
    """The nth Monday-to-Friday day of the month, counting from 0."""
    days = [first + timedelta(days=n) for n in range(28) if (first + timedelta(days=n)).weekday() < 5]
    return str(days[nth])


def cell(page, day: str):
    return page.locator(f'#view [data-zone="day:{day}"]')


def open_month(page, server, first: date) -> None:
    if page.viewport_size["width"] > 600:
        page.set_viewport_size({"width": 1500, "height": 1300})
    page.goto(f"{server['base']}#/v/calendar/month/{first:%Y-%m}")
    settle(page)


def test_names_open_and_drag_to_another_day(server, page_at):
    first = a_month(server)
    on, to, due = weekday_in(first, 2), weekday_in(first, 4), weekday_in(first, 9)
    task = add(server, "Month mover", planned_day=on, estimate=90)
    api(server["base"], "PATCH", f"items/{task['id']}", {"due": due})  # a due date is set by a change, not when a task is made
    page = page_at("desktop", ALL_DAYS)
    open_month(page, server, first)
    expect(page.locator("#view h2")).to_have_text(first.strftime("%B %Y"))
    expect(page.get_by_role("radiogroup", name="Calendar shows").get_by_role("radio", name="Month")).to_be_checked()
    expect(cell(page, on)).to_contain_text("Month mover")
    expect(cell(page, on)).to_contain_text("1 h 30 min")
    expect(cell(page, due).get_by_title("Due: Month mover")).to_be_visible()
    cell(page, on).get_by_text("Month mover").click()
    expect(page.locator("#panel")).to_be_visible()
    page.keyboard.press("Escape")
    drag(page, cell(page, on).locator(f'li[data-id="{task["id"]}"]'), cell(page, to))
    eventually(lambda: item_now(server, task["id"])["planned_day"] == to, what="the task to move to its new day")
    assert str(item_now(server, task["id"])["due"]).startswith(due)
    expect(cell(page, to)).to_contain_text("Month mover")
    iso_week = date.fromisoformat(on).isocalendar()[1]
    expect(page.locator("#view").get_by_role("rowheader", name=f"Week {iso_week}")).to_be_visible()
    check_page(page, "month")
    assert page.errors == []


def test_a_crowded_day_opens_in_place(server, page_at):
    first = a_month(server)
    day = weekday_in(first, 6)
    for n in range(5):
        add(server, f"Crowd {n}", planned_day=day)
    page = page_at("desktop", ALL_DAYS)
    open_month(page, server, first)
    expect(cell(page, day).locator("li[data-id]")).to_have_count(3)
    cell(page, day).get_by_role("button", name="+2 more").click()
    expect(cell(page, day).locator("li[data-id]")).to_have_count(5)


def test_add_on_a_day(server, page_at):
    first = a_month(server)
    day = weekday_in(first, 7)
    page = page_at("desktop", ALL_DAYS)
    open_month(page, server, first)
    cell(page, day).dblclick(position={"x": 60, "y": 60})
    box = cell(page, day).get_by_role("combobox")
    box.fill("Born in the month")
    box.press("Enter")
    eventually(lambda: any(i["title"] == "Born in the month" and i["planned_day"] == day for i in api(server["base"], "GET", "state")["items"]),
               what="the task to be added on its day")
    expect(cell(page, day)).to_contain_text("Born in the month")


def test_the_days_after_the_month(server, page_at):
    first = a_month(server)
    after = (first + timedelta(days=32)).replace(day=1)
    task = add(server, "Into next month", planned_day=weekday_in(first, 1))
    page = page_at("desktop", ALL_DAYS)
    open_month(page, server, first)
    greyed = cell(page, str(after))
    expect(greyed).to_have_attribute("data-out", "true")
    drag(page, cell(page, weekday_in(first, 1)).locator(f'li[data-id="{task["id"]}"]'), greyed)
    eventually(lambda: item_now(server, task["id"])["planned_day"] == str(after), what="the drop on next month's day")
    greyed.get_by_title(re.compile(r"^Open ")).click()
    page.wait_for_url(f"**/#/v/calendar/month/{after:%Y-%m}")


def test_colour_by_is_saved_with_the_view(server, page_at):
    page = page_at("desktop")
    open_month(page, server, a_month(server))
    page.get_by_role("radiogroup", name="Colour by").get_by_role("radio", name="Home/Work").click()
    tabs = page.get_by_role("tablist", name="View tabs")
    expect(tabs.get_by_role("tab", name="Calendar").get_by_title("Changed, not saved")).to_be_visible()
    page.get_by_role("button", name="Discard").click()
    expect(page.get_by_role("radiogroup", name="Colour by").get_by_role("radio", name="Stream")).to_be_checked()


def test_unplanned_to_a_day(server, page_at):
    first = a_month(server)
    day = weekday_in(first, 8)
    task = add(server, "Waiting for a day")
    page = page_at("desktop", ALL_DAYS)
    open_month(page, server, first)
    page.get_by_role("button", name="Unplanned").click()
    panel = page.locator('#view [data-zone="unplanned"]')
    panel.get_by_role("searchbox", name="Find an unplanned task").fill("waiting for")
    expect(panel.locator("li[data-id]")).to_have_count(1)
    drag(page, panel.locator(f'li[data-id="{task["id"]}"]'), cell(page, day))
    eventually(lambda: item_now(server, task["id"])["planned_day"] == day, what="the task to be planned")


def test_a_full_day_turns_amber(server, page_at):
    first = a_month(server)
    day = weekday_in(first, 10)
    add(server, "A long one", planned_day=day, estimate=600)
    page = page_at("desktop", ALL_DAYS)
    open_month(page, server, first)
    expect(cell(page, day).get_by_title(re.compile("past your working hours"))).to_have_text("10 h")


def test_on_a_phone(server, page_at):
    first = a_month(server)
    page = page_at("phone")
    open_month(page, server, first)
    expect(page.locator("#view h2")).to_have_text(first.strftime("%B %Y"))
    check_page(page, "month-phone")
    page.get_by_role("button", name="Unplanned").click()
    expect(page.locator('#view [data-zone="unplanned"]').get_by_role("searchbox")).to_be_in_viewport()
    check_page(page, "month-phone-unplanned")
    assert page.errors == []


def test_it_opens_on_this_week_and_runs_on_into_next_month(server, page_at):
    now = date.fromisoformat(today(server))
    monday = now - timedelta(days=now.weekday())
    on, to = str(monday + timedelta(days=6)), str(monday + timedelta(days=27))  # a quiet Sunday, and three weeks on, often in another month
    task = add(server, "Roll it on", planned_day=on)
    page = page_at("desktop", ALL_DAYS)
    page.set_viewport_size({"width": 1500, "height": 1300})
    page.goto(f"{server['base']}#/v/calendar/month")
    settle(page)
    expect(page.locator(f'#view [data-zone="day:{monday}"]')).to_be_visible()
    expect(page.locator(f'#view [data-zone="day:{monday + timedelta(days=34)}"]')).to_be_visible()  # five weeks
    expect(page.locator(f'#view [data-zone="day:{monday - timedelta(days=1)}"]')).to_have_count(0)  # nothing before this week
    drag(page, cell(page, on).locator(f'li[data-id="{task["id"]}"]'), cell(page, to))
    eventually(lambda: item_now(server, task["id"])["planned_day"] == to, what="the task to move three weeks on")

    page.get_by_role("button", name="Next month").click()  # the whole of next month
    nxt = (now.replace(day=1) + timedelta(days=32)).replace(day=1)
    expect(page.locator("#view h2")).to_have_text(nxt.strftime("%B %Y"))
    assert page.url.endswith(f"/month/{nxt:%Y-%m}")
    page.get_by_role("button", name="This week").click()
    expect(page.locator("#view h2")).to_contain_text(now.strftime("%B %Y"))
    assert page.url.endswith("/month")
    page.get_by_role("button", name="This month").click()  # the whole of this month
    expect(page.locator("#view h2")).to_have_text(now.strftime("%B %Y"))
    assert page.url.endswith(f"/month/{now:%Y-%m}")
    assert page.errors == []
