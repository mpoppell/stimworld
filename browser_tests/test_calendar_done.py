"""A finished task stays on the calendar, ticked, where it was: in the Schedule (List and Hours), the Week and the Month."""
import re

from playwright.sync_api import expect

from conftest import api, settle

COVERS = {"Schedule", "ScheduleRow", "DayTimeline", "DayHours", "Week", "DayColumn", "MonthDay"}  # what this file checks, for affected.py


def test_a_finished_task_stays_where_it_was(server, page_at):
    base = server["base"]
    state = api(base, "GET", "state")
    today = state["today"]
    task = api(base, "POST", "items", {"title": "Sweep the deck", "context": "home"})["item"]
    api(base, "PATCH", f"items/{task['id']}", {"planned_day": today, "planned_time": "23:00"})
    api(base, "POST", f"items/{task['id']}/complete")
    page = page_at("desktop")
    page.goto(f"{base}#/v/calendar/day/{today}")
    settle(page)
    expect(page.locator("#view li", has_text="Sweep the deck").first).to_be_visible()  # in the Schedule's list
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="Hours").click()
    expect(page.locator(f'[data-block][data-id="{task["id"]}"][data-done]')).to_be_visible()
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="List").click()
    page.goto(f"{base}#/v/calendar/week")
    settle(page)
    expect(page.locator(f'#view li[data-id="{task["id"]}"][data-done]')).to_have_count(1)
    page.goto(f"{base}#/v/calendar/month")
    settle(page)
    more = page.locator(f'[data-zone="day:{today}"]').get_by_role("button", name=re.compile(r"^\+\d+ more$"))
    if more.count():  # finished tasks come after the open ones, so may be under "+N more"
        more.click()
    expect(page.locator(f'#view li[data-id="{task["id"]}"][data-done]')).to_have_count(1)
