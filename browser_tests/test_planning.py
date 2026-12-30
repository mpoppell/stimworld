"""Plan the day opens in the Day view: the Schedule's hours with your task lists beside them, until Done."""
import re
from datetime import date, timedelta

from playwright.sync_api import expect

from conftest import api, eventually, settle
from test_actions import add, item_now, today
from test_dialogs import swipe_left, task_row
from test_time_grid import drop_at, grid

COVERS = {"PlanningBoard", "PlanningTools", "Today", "WeekDay", "Schedule", "DayHours", "When", "Navigation", "planning"}  # what this file checks, for affected.py


def wide(page):
    page.set_viewport_size({"width": 1400, "height": 1300})


def open_today(server, page):
    page.goto(f"{server['base']}#/today")
    settle(page)


def switch(page):
    return page.get_by_role("radiogroup", name="Show the day as")


def plan(page):
    switch(page).get_by_role("radio", name="Plan").click()
    expect(switch(page).get_by_role("radio", name="Plan")).to_be_checked()
    return page.get_by_role("region", name="Planning")


def sections(page):
    return page.locator("#view section").evaluate_all("els => els.map(e => e.getAttribute('aria-label') || e.dataset.zone)")


def test_plan_the_day_opens_beside_the_schedule(server, page_at):
    add(server, "Beside me", planned_day=today(server))
    page = page_at("desktop")
    wide(page)
    open_today(server, page)
    board = plan(page)
    expect(page.locator("dialog[open]")).to_have_count(0)
    hours, focus = grid(page, today(server)), board.locator("section[data-zone='focus']")
    expect(hours).to_be_visible()
    expect(focus).to_be_visible()
    assert focus.bounding_box()["x"] >= hours.bounding_box()["x"] + hours.bounding_box()["width"]
    assert page.errors == []


def test_drag_from_the_lists_while_planning(server, page_at):
    task = add(server, "Drag me in", planned_day=today(server), estimate=30)
    page = page_at("desktop")
    wide(page)
    open_today(server, page)
    board = plan(page)
    hours = grid(page, today(server))
    tall = page.evaluate("document.documentElement.scrollHeight")  # early in the morning the hours start at midnight, taller than the window
    page.set_viewport_size({"width": 1400, "height": max(1300, tall + 100)})
    drop_at(page, board.locator(f'li[data-id="{task["id"]}"]').first, hours, 11 * 60)
    eventually(lambda: item_now(server, task["id"])["planned_time"] == "11:00", what="the task at 11")
    assert page.errors == []


def test_fill_and_clear_from_the_header(server, page_at):
    day = (date.fromisoformat(today(server)) + timedelta(days=1)).isoformat()
    one, two = (add(server, t, planned_day=day, estimate=30) for t in ("Fill one", "Fill two"))
    page = page_at("desktop")
    wide(page)
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    board = plan(page)
    expect(board.locator("section[data-zone='focus']")).to_have_count(0)  # Focus is today's only
    fill = page.get_by_role("button", name=re.compile(r"^Fill the gaps \(\d+\)$"))
    promised = int(re.search(r"\d+", fill.inner_text()).group())
    assert promised > 0
    timed = lambda: [i for i in api(server["base"], "GET", "state")["items"] if i["planned_day"] == day and i["planned_time"] and i["status"] == "open"]
    before = len(timed())
    fill.click()  # earlier checks' tasks are meant for this day too, so it fills in their order: count what it promised
    eventually(lambda: len(timed()) == before + promised, what=f"{promised} more tasks to get a time")
    page.get_by_role("button", name="Clear the plan").click()
    eventually(lambda: timed() == [], what="the times to go")
    assert item_now(server, one["id"])["planned_day"] == day and item_now(server, two["id"])["planned_day"] == day
    assert page.errors == []


def test_done_leaves_the_day_view_as_it_was(server, page_at):
    add(server, "Still here", planned_day=today(server))
    page = page_at("desktop")
    wide(page)
    open_today(server, page)
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="List").click()
    before = sections(page)
    board = plan(page)
    expect(grid(page, today(server))).to_be_visible()  # planning shows the hours
    expect(board.get_by_role("button", name="Done", exact=True)).to_have_count(0)  # the switch does it
    expect(page.get_by_role("region", name="Schedule").get_by_role("button", name="Plan the day")).to_have_count(0)
    switch(page).get_by_role("radio", name="Day").click()
    expect(page.get_by_role("region", name="Planning")).to_have_count(0)
    expect(switch(page).get_by_role("radio", name="Day")).to_be_checked()
    assert sections(page) == before
    expect(page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="List")).to_be_checked()  # and puts List back
    page.reload()
    settle(page)
    expect(page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="List")).to_be_checked()
    assert page.errors == []


def test_leaving_the_page_ends_planning(server, page_at):
    page = page_at("desktop")
    wide(page)
    open_today(server, page)
    plan(page)
    page.goto(f"{server['base']}#/v/calendar/week")
    settle(page)
    open_today(server, page)
    expect(page.get_by_role("region", name="Planning")).to_have_count(0)
    assert page.errors == []


def test_at_a_time_today_picks_the_task(server, page_at):
    task = add(server, "At a time", planned_day=today(server), estimate=15)
    page = page_at("phone")
    open_today(server, page)
    swipe_left(page, task_row(page, task))
    page.locator("dialog[open]").get_by_role("button", name="At a time today").click()
    board = page.get_by_role("region", name="Planning")
    expect(page.locator("#view")).to_contain_text("Now tap a time on the day.")
    hours = grid(page, today(server))
    hours.evaluate("el => window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 300)")  # clear of the bar that stays at the top
    box = hours.bounding_box()
    start, end = int(hours.get_attribute("data-from")), int(hours.get_attribute("data-to"))
    at = (start + end) // 2  # the middle of the day's hours
    page.mouse.click(box["x"] + box["width"] * 0.25, box["y"] + (at - start) / (end - start) * box["height"])
    def near():
        t = item_now(server, task["id"])["planned_time"]
        return t is not None and abs(int(t[:2]) * 60 + int(t[3:]) - at) <= 20  # the time tapped, to the quarter hour
    eventually(near, what="the task at the time tapped")
    api(server["base"], "PATCH", f"items/{task['id']}", {"planned_day": None})
    assert page.errors == []


def test_phone_stacks_the_lists_under_the_schedule(server, page_at):
    add(server, "Under it", planned_day=today(server))
    page = page_at("phone")
    open_today(server, page)
    page.get_by_role("link", name="Plan").last.click()  # on a phone the tab bar plans the day
    board = page.get_by_role("region", name="Planning")
    expect(switch(page).get_by_role("radio", name="Plan")).to_be_checked()
    hours, focus = grid(page, today(server)), board.locator("section[data-zone='focus']")
    assert focus.bounding_box()["y"] >= hours.bounding_box()["y"] + hours.bounding_box()["height"]
    assert page.errors == []


def test_the_switch_stays_on_plan_going_to_the_next_day(server, page_at):
    page = page_at("desktop")
    wide(page)
    open_today(server, page)
    plan(page)
    page.get_by_role("button", name="Next day").click()
    expect(switch(page).get_by_role("radio", name="Plan")).to_be_checked()
    expect(page.get_by_role("region", name="Planning")).to_be_visible()
    expect(page).to_have_url(re.compile((date.fromisoformat(today(server)) + timedelta(days=1)).isoformat()))  # on the next day
    assert page.errors == []


def test_the_lists_sit_right_beside_the_schedule_and_the_controls_with_the_switch(server, page_at):
    add(server, "Beside it", planned_day=today(server))
    page = page_at("desktop")
    page.set_viewport_size({"width": 2560, "height": 1300})
    open_today(server, page)
    board = plan(page)
    schedule, focus = page.get_by_role("region", name="Schedule"), board.locator("section[data-zone='focus']")
    gap = focus.bounding_box()["x"] - (schedule.bounding_box()["x"] + schedule.bounding_box()["width"])
    assert 0 <= gap <= 40, gap  # no empty middle
    fill, flip = page.get_by_role("button", name=re.compile("^Fill the gaps")), switch(page)
    assert abs(fill.bounding_box()["y"] - flip.bounding_box()["y"]) < 24  # one row with the switch
    assert page.errors == []


def test_a_lone_meeting_spans_the_hours_and_a_blocks_x_waits_for_a_hover(server, page_at):
    day = (date.fromisoformat(today(server)) + timedelta(days=1)).isoformat()
    task = add(server, "Hover me", planned_day=day, estimate=30)
    events = [e for e in api(server["base"], "GET", "state")["agenda"]["events"] if e.get("start", "").startswith(day)]
    busy = {int(e["start"][11:13]) for e in events if len(e.get("start", "")) > 13}  # the sample meetings move with the clock
    hour = next(h for h in range(10, 17) if not {h - 1, h, h + 1} & busy)
    api(server["base"], "PATCH", f"items/{task['id']}", {"planned_time": f"{hour:02d}:00"})
    page = page_at("desktop")
    page.set_viewport_size({"width": 1400, "height": 1300})
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="Hours").click()
    hours = grid(page, day)
    block = hours.locator(f'[data-block][data-id="{task["id"]}"]')
    lone = block.bounding_box()["width"] / hours.bounding_box()["width"]
    assert lone > 0.7, lone  # nothing beside it, so it takes the width
    remove = block.get_by_role("button", name=re.compile("^Take")).locator("xpath=..")  # the ✕'s holder fades in
    expect(remove).to_have_css("opacity", "0")
    block.hover()
    expect(remove).to_have_css("opacity", "1")
    assert page.errors == []


def test_rows_keep_their_buttons_for_a_hover_while_planning(server, page_at):
    task = add(server, "Quiet row", planned_day=today(server))
    page = page_at("desktop")
    wide(page)
    open_today(server, page)
    row = page.locator(f'#view section[data-zone="today"] li[data-id="{task["id"]}"]')
    later = row.get_by_role("button", name="Move Quiet row to tomorrow", exact=True)
    expect(later).to_be_visible()  # the Day view as ever
    board = plan(page)
    row = board.locator(f'li[data-id="{task["id"]}"]')
    later = row.get_by_role("button", name="Move Quiet row to tomorrow", exact=True)
    expect(later).to_be_hidden()
    row.hover()
    expect(later).to_be_visible()
    assert page.errors == []
