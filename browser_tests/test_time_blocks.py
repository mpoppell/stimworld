"""When a planned task's time comes, Today asks whether to start it, and Start times it with a pomodoro."""
from datetime import datetime, timedelta

from playwright.sync_api import expect

from conftest import api, check_page, eventually, settle

COVERS = {"BlockAsk", "Today"}  # what this file checks, for affected.py


def test_today_asks_at_a_blocks_time_and_start_times_it(server, page_at):
    base = server["base"]
    now = datetime.fromisoformat(api(base, "GET", "state")["now"]) - timedelta(minutes=1)
    task = api(base, "POST", "items", {"title": "Sand the deck", "context": "home"})["item"]
    api(base, "PATCH", f"items/{task['id']}", {"planned_day": now.date().isoformat(), "planned_time": now.strftime("%H:%M")})
    eventually(lambda: (api(base, "GET", "state").get("block_ask") or {}).get("id") == task["id"], timeout=15, what="the block to ask")
    page = page_at("phone")
    page.goto(f"{base}#/today")
    settle(page)
    card = page.get_by_role("region", name="Time block")
    expect(card).to_contain_text("Sand the deck starts now.")
    check_page(page, "time-block-ask", width=True)
    card.get_by_role("button", name="Start", exact=True).click()
    expect(card).to_have_count(0)
    timer = api(base, "GET", "state")["timer"]
    assert timer and timer.get("item_id") == task["id"]
    api(base, "POST", "timer/stop", {})  # leave no timer running, or the queue would move other checks' tasks
