"""Worked time stays on the Schedule after the timer stops, and the Schedule's task rows have the task's own buttons."""
from playwright.sync_api import expect

from conftest import api, eventually, settle
from test_actions import add, item_now, today

COVERS = {"DayTimeline", "Schedule", "ScheduleRow", "DayHours", "DayColumn"}  # what this file checks, for affected.py


def schedule_as(page, kind):
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name=kind).click()


def worked_on(server, title):
    task = add(server, title, planned_day=today(server))
    api(server["base"], "POST", "timer/start", {"mode": "pomodoro", "item_id": task["id"]})
    api(server["base"], "POST", "timer/stop", {})
    return task


def test_worked_time_stays_after_stopping(server, page_at):
    task = worked_on(server, "UAT")
    page = page_at("desktop")
    page.set_viewport_size({"width": 1400, "height": 1300})
    page.goto(f"{server['base']}#/today")
    settle(page)
    schedule_as(page, "Hours")
    block = page.locator(f'[data-block][data-worked][data-id="{task["id"]}"]')
    expect(block).to_have_attribute("title", "UAT, worked 0 min")
    now = item_now(server, task["id"])
    assert now["focus"]  # still in Focus
    if now["planned_time"]:  # and back in the next free gap, if one is left today
        expect(page.locator(f'[data-block][data-id="{task["id"]}"]:not([data-worked])')).to_have_count(1)
    block.click()
    expect(page.locator("#panel").get_by_role("textbox", name="Title")).to_have_value("UAT")
    assert page.errors == []


def test_worked_rows_in_list(server, page_at):
    task = worked_on(server, "Review notes")
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    schedule_as(page, "List")
    row = page.get_by_role("region", name="Schedule").locator("li", has_text="Review notes").filter(has_text="worked")
    expect(row).to_have_count(1)
    assert page.errors == []


def test_schedule_row_has_task_buttons(server, page_at):
    task = add(server, "Ring the bank", planned_day=today(server), link="https://example.com/task/1")
    api(server["base"], "PATCH", f"items/{task['id']}", {"planned_time": "23:00"})
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    schedule_as(page, "List")
    row = page.get_by_role("region", name="Schedule").locator("li", has_text="Ring the bank")
    expect(row.get_by_role("link", name="Open the link: Ring the bank", exact=True)).to_be_visible()
    expect(row.get_by_role("button", name="Move Ring the bank to tomorrow", exact=True)).to_be_visible()
    row.get_by_role("button", name="Complete Ring the bank", exact=True).click()
    eventually(lambda: item_now(server, task["id"])["status"] == "done", what="the task done from the Schedule")
    assert page.errors == []


def test_the_task_being_worked_on_keeps_its_buttons(server, page_at):
    task = add(server, "Deep work", planned_day=today(server))
    api(server["base"], "POST", "timer/start", {"mode": "pomodoro", "item_id": task["id"]})
    try:
        page = page_at("desktop")
        page.goto(f"{server['base']}#/today")
        settle(page)
        schedule_as(page, "List")
        rows = page.get_by_role("region", name="Schedule").locator("li", has_text="Deep work")
        expect(rows).to_have_count(1)  # one row: the time being worked, not the plan as well
        expect(rows.get_by_role("button", name="Pause the timer")).to_be_visible()
        expect(rows.get_by_role("button", name="Complete Deep work")).to_be_visible()
        expect(page.get_by_role("region", name="Schedule").get_by_role("button", name="Start", exact=True)).to_have_count(0)
        assert page.errors == []
    finally:
        api(server["base"], "POST", "timer/stop", {})
