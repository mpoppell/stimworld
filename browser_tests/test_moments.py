"""Doses and reminders on the calendar: each reminded task once, at its first reminder, with when it was done."""
from datetime import datetime, timedelta, timezone

from playwright.sync_api import expect

from conftest import api, eventually, settle
from test_actions import add, today

COVERS = {"Schedule", "DayTimeline", "ScheduleRow", "DayHours"}  # what this file checks, for affected.py


def reminded(server, title):
    """A task for today whose reminder has just gone off, as the laundry's does."""
    task = add(server, title, planned_day=today(server))
    soon = (datetime.now(timezone.utc) - timedelta(seconds=5)).isoformat(timespec="seconds")
    api(server["base"], "PATCH", f"items/{task['id']}", {"remind_at": soon})
    eventually(lambda: any(r["item_id"] == task["id"] and not r["later"] for r in api(server["base"], "GET", "state").get("reminders", [])),
               timeout=20, what="the reminder to go off")
    return task


def test_a_reminder_shows_once_with_when_it_was_done(server, page_at):
    task = reminded(server, "Unload the laundry")
    api(server["base"], "POST", f"items/{task['id']}/complete")
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="List").click()
    schedule = page.get_by_role("region", name="Schedule")
    rows = schedule.locator("li", has_text="Unload the laundry")
    expect(rows.filter(has_text="done")).to_have_count(1)
    assert page.errors == []


def test_hours_marks_a_reminder(server, page_at):
    task = reminded(server, "Unload the dishwasher")
    page = page_at("desktop")
    page.set_viewport_size({"width": 1400, "height": 1300})
    page.goto(f"{server['base']}#/today")
    settle(page)
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="Hours").click()
    mark = page.locator('[data-moment="reminder"]').and_(page.get_by_role("button", name="Unload the dishwasher, not done yet"))
    expect(mark).to_have_count(1)
    mark.click()
    expect(page.locator("#panel").get_by_role("textbox", name="Title")).to_have_value("Unload the dishwasher")
    api(server["base"], "POST", f"items/{task['id']}/complete")
    assert page.errors == []


def test_reminders_at_the_same_time_sit_side_by_side(server, page_at):
    a, b = reminded(server, "Feed the cat"), reminded(server, "Water the plants")
    page = page_at("desktop")
    page.set_viewport_size({"width": 1400, "height": 1300})
    page.goto(f"{server['base']}#/today")
    settle(page)
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="Hours").click()
    one = page.get_by_role("button", name="Feed the cat, not done yet").bounding_box()
    two = page.get_by_role("button", name="Water the plants, not done yet").bounding_box()
    assert one["x"] + one["width"] <= two["x"] or two["x"] + two["width"] <= one["x"], (one, two)  # neither covers the other
    for t in (a, b):
        api(server["base"], "POST", f"items/{t['id']}/complete")
    assert page.errors == []
