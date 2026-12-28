"""Starting a pomodoro on a task from Today puts it in Focus and on today's schedule."""
from playwright.sync_api import expect

from conftest import api, settle

COVERS = {"TaskRow", "TaskList", "Today"}  # what this file checks, for affected.py


def test_starting_a_pomodoro_puts_the_task_in_focus(server, page_at):
    base = server["base"]
    today = api(base, "GET", "state")["today"]
    task = api(base, "POST", "items", {"title": "Rake the leaves", "context": "home"})["item"]
    api(base, "PATCH", f"items/{task['id']}", {"planned_day": today})
    page = page_at("desktop")
    page.goto(f"{base}#/today")
    settle(page)
    row = page.locator(f"li[data-id='{task['id']}']").first
    row.hover()
    row.get_by_role("button", name="Start a pomodoro on this").click()
    focus = page.locator("section[data-zone='focus']")
    expect(focus.locator(f"li[data-id='{task['id']}']")).to_have_count(1)
    item = next(i for i in api(base, "GET", "state")["items"] if i["id"] == task["id"])
    assert item["focus"] and item["planned_day"] == today and item["planned_time"]
    api(base, "POST", "timer/stop", {})  # leave no timer running for the other checks
