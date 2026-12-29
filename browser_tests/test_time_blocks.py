"""When a planned task's time comes, Stimworld asks by notification, not with a banner on Today; starting the task from its row settles it."""
from datetime import datetime, timedelta

from playwright.sync_api import expect

from conftest import api, eventually, settle

COVERS = {"Today", "Schedule"}  # what this file checks, for affected.py


def test_a_blocks_time_asks_without_a_banner_and_its_row_starts_it(server, page_at):
    base = server["base"]
    now = datetime.fromisoformat(api(base, "GET", "state")["now"]) - timedelta(minutes=1)
    task = api(base, "POST", "items", {"title": "Sand the deck", "context": "home"})["item"]
    api(base, "PATCH", f"items/{task['id']}", {"planned_day": now.date().isoformat(), "planned_time": now.strftime("%H:%M")})
    eventually(lambda: (api(base, "GET", "state").get("block_ask") or {}).get("id") == task["id"], timeout=15, what="the block to ask")
    page = page_at("phone")
    page.goto(f"{base}#/today")
    settle(page)
    expect(page.get_by_role("region", name="Time block")).to_have_count(0)  # no banner: the phone asks
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="List").click()
    row = page.get_by_role("region", name="Schedule").locator("li", has_text="Sand the deck")
    row.get_by_role("button", name="Start a pomodoro on Sand the deck").click()
    eventually(lambda: (api(base, "GET", "state")["timer"] or {}).get("item_id") == task["id"], what="the pomodoro to start")
    eventually(lambda: api(base, "GET", "state").get("block_ask") is None, timeout=15, what="the question to be settled")
    api(base, "POST", "timer/stop", {})  # leave no timer running, or the queue would move other checks' tasks
    assert page.errors == []
