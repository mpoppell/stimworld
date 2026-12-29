"""Today moves a task to tomorrow with one button, and Move the rest puts tasks whose time has passed into free time."""
from datetime import datetime, timedelta

from playwright.sync_api import expect

from conftest import api, check_page, settle

COVERS = {"TaskRow", "TaskList", "TaskSection", "Today"}  # what this file checks, for affected.py


def item(base, task_id):
    return next(i for i in api(base, "GET", "state")["items"] if i["id"] == task_id)


def test_move_to_tomorrow_and_move_the_rest(server, page_at):
    base = server["base"]
    now = datetime.fromisoformat(api(base, "GET", "state")["now"])
    late = now - timedelta(minutes=10)  # passed, but not yet by the 15 minutes after which it moves by itself
    if late.date() != now.date():
        late = now
    soon = api(base, "POST", "items", {"title": "Oil the hinges", "context": "home"})["item"]
    api(base, "PATCH", f"items/{soon['id']}", {"planned_day": now.date().isoformat()})
    missed = api(base, "POST", "items", {"title": "Patch the fence", "context": "home"})["item"]
    api(base, "PATCH", f"items/{missed['id']}", {"planned_day": now.date().isoformat(), "planned_time": late.strftime("%H:%M")})
    page = page_at("phone")
    page.goto(f"{base}#/today")
    settle(page)
    page.get_by_role("button", name="Move Oil the hinges to tomorrow").click()
    expect(page.get_by_role("button", name="Move Oil the hinges to tomorrow")).to_have_count(0)  # now under Coming up this week
    assert item(base, soon["id"])["planned_day"] == (now.date() + timedelta(days=1)).isoformat()
    if late != now:
        button = page.get_by_role("button", name="Move the rest (1)")
        check_page(page, "move-the-rest", width=True)
        button.click()
        expect(button).to_have_count(0)
        moved = item(base, missed["id"])  # into free time from now: later today, or another day when today is full
        assert (moved["planned_day"], moved["planned_time"]) >= (now.date().isoformat(), now.strftime("%H:%M"))
