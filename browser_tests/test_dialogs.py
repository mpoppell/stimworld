"""The windows over a page: search (Ctrl+K), when to do a task, planning the day, and connecting two tasks."""
import re
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, HA_TZ, api, eventually, seed, settle, start_server
from test_actions import add, item_now, today
from test_lists import task_row

COVERS = {"Dialogs", "Finder", "Palette", "When", "Planner", "Connect"}  # what this file checks, for affected.py


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("dialogs"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    api(server["base"], "PATCH", "settings", {"work_start": "00:00", "work_end": "23:45", "working_days": [0, 1, 2, 3, 4, 5, 6]})
    api(server["base"], "POST", "context", {"context": "both"})  # seed() chose this, but in the evening the new hours drop that choice
    yield server
    proc.terminate()
    proc.wait(10)


def at(page, server, view="today"):
    page.goto(f"{server['base']}#/{view}")
    settle(page)
    return page.locator("dialog[open]")


def test_search_finds_a_task_goes_places_and_adds(server, page_at):
    task = add(server, "Zebra crossing")
    page = page_at("desktop")
    dlg = at(page, server)
    page.keyboard.press("Control+k")
    box = dlg.get_by_role("searchbox")
    expect(box).to_be_focused()
    expect(dlg.get_by_role("option")).to_have_count(8)
    page.keyboard.type("zebra")
    expect(dlg.get_by_role("option").first).to_contain_text("Zebra crossing")
    page.keyboard.press("ArrowDown")
    expect(dlg.get_by_role("option", selected=True)).to_have_text("Add “zebra” as a task")
    page.keyboard.press("ArrowUp")
    page.keyboard.press("Enter")
    expect(dlg).to_have_count(0)
    expect(page.locator("#panel")).to_be_visible()
    page.keyboard.press("Escape")
    page.keyboard.press("Control+k")
    page.keyboard.type("go to week")
    page.keyboard.press("Enter")
    page.wait_for_url("**/#/v/calendar/week/**")
    page.keyboard.press("Control+k")
    page.keyboard.type("Brand new thing to do")
    dlg.get_by_role("option", name="Add “Brand new thing to do” as a task").click()
    eventually(lambda: any(i["title"] == "Brand new thing to do" for i in api(server["base"], "GET", "state")["items"]), what="it to be added")
    page.keyboard.press("Control+k")
    page.keyboard.press("Escape")
    expect(dlg).to_have_count(0)
    page.keyboard.press("Control+k")
    page.mouse.click(5, 5)  # outside it
    expect(dlg).to_have_count(0)
    assert task and page.errors == []


def swipe_left(page, row):
    row.scroll_into_view_if_needed()
    box = row.bounding_box()
    row.evaluate("""(li, [x, y]) => {
      const send = (type, at) => li.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9, pointerType: "touch", clientX: at, clientY: y }));
      send("pointerdown", x);
      for (let n = 1; n <= 8; n++) send("pointermove", x - 260 * n / 8);
      send("pointerup", x - 260);
    }""", [box["x"] + box["width"] / 2, box["y"] + box["height"] / 2])


def test_when_to_do_a_task(server, page_at):
    here = date.fromisoformat(today(server))
    monday = here + timedelta(days=7 - here.weekday())
    task = add(server, "Say when", planned_day=str(here))
    page = page_at("phone")
    dlg = at(page, server)

    def pick(choice, done, what):
        api(server["base"], "PATCH", f"items/{task['id']}", {"planned_day": str(here), "planned_week": None})  # so it's on Today
        eventually(lambda: page.evaluate(f"S.items.find(i => i.id === {task['id']}).planned_day") == str(here), what="the page to know")
        expect(task_row(page, task)).to_be_visible()
        swipe_left(page, task_row(page, task))
        expect(dlg).to_contain_text("Say when")
        choice()
        expect(dlg).to_have_count(0)
        eventually(lambda: done(item_now(server, task["id"])), what=what)

    pick(lambda: dlg.get_by_role("button", name="Tomorrow").click(), lambda i: i["planned_day"] == str(here + timedelta(days=1)), "tomorrow")
    pick(lambda: dlg.get_by_role("button", name="Next week").click(), lambda i: i["planned_week"] == str(monday) and not i["planned_day"], "next week")
    pick(lambda: dlg.locator('input[type="date"]').fill(str(here + timedelta(days=9))), lambda i: i["planned_day"] == str(here + timedelta(days=9)), "that day")
    pick(lambda: dlg.get_by_role("button", name="No day").click(), lambda i: not i["planned_day"] and not i["planned_week"], "no day")
    assert page.errors == []


def test_at_a_time_today_opens_the_planner_with_the_task_picked(server, page_at):
    task = add(server, "At a time", planned_day=today(server), estimate=15)
    page = page_at("phone")
    dlg = at(page, server)
    swipe_left(page, task_row(page, task))
    dlg.get_by_role("button", name="At a time today").click()
    expect(dlg).to_contain_text("Plan today")
    expect(dlg).to_contain_text("Now tap a time on the day.")
    late = datetime.now(ZoneInfo(HA_TZ)).hour >= 20  # the screens use the server's real clock, so late at night today is full
    if late and dlg.get_by_text(re.compile("No free time in your hours|Your hours are over for today")).count():
        pytest.skip("late in the evening there's no free time left today to tap")
    dlg.get_by_role("button", name="free from").last.click()
    eventually(lambda: item_now(server, task["id"])["planned_time"], what="a time for it")
    api(server["base"], "PATCH", f"items/{task['id']}", {"planned_day": None})
    assert page.errors == []


def test_planning_tomorrow_without_dragging(server, page_at):
    day = str(date.fromisoformat(today(server)) + timedelta(days=1))
    one, two = (add(server, t, planned_day=day, estimate=30) for t in ("Plan one", "Plan two"))
    page = page_at("desktop")
    dlg = at(page, server, f"week/{day}")
    page.get_by_role("button", name="Plan this day").click()
    expect(dlg.locator("h2")).to_have_text("Plan Tomorrow")
    dlg.get_by_role("button", name="Fill the gaps").click()
    eventually(lambda: item_now(server, one["id"])["planned_time"] and item_now(server, two["id"])["planned_time"], what="both to get a time")
    block = dlg.locator(f'[data-id="{one["id"]}"]')
    before = item_now(server, one["id"])["planned_time"]
    block.focus()
    page.keyboard.press("ArrowDown")
    eventually(lambda: item_now(server, one["id"])["planned_time"] > before, what="it to move a quarter of an hour later")
    dlg.get_by_role("button", name="Clear the plan").click()
    eventually(lambda: not item_now(server, one["id"])["planned_time"] and not item_now(server, two["id"])["planned_time"], what="the times to go")
    dlg.get_by_label("How long Plan one takes").select_option("90")
    eventually(lambda: item_now(server, one["id"])["estimate"] == 90, what="the estimate to change")
    dlg.get_by_role("button", name="Other tasks").click()
    expect(dlg).to_contain_text("Paint the fence")
    dlg.get_by_role("button", name="Close").click()
    expect(dlg).to_have_count(0)
    assert page.errors == []


def test_connecting_two_tasks_held_together(server, page_at):
    one, two = (add(server, t, planned_day=today(server)) for t in ("Held one", "Held two"))
    page = page_at("desktop")
    page.set_viewport_size({"width": 1280, "height": 2000})
    dlg = at(page, server)
    a, b = task_row(page, one).bounding_box(), task_row(page, two).bounding_box()
    page.mouse.move(a["x"] + 200, a["y"] + a["height"] / 2)
    page.mouse.down()
    page.mouse.move(b["x"] + 200, b["y"] + b["height"] / 2, steps=8)
    page.wait_for_timeout(900)
    page.mouse.up()
    dlg.get_by_role("button", name="Held two is a subtask of Held one").click()
    expect(dlg).to_have_count(0)
    eventually(lambda: item_now(server, one["id"])["subtask_progress"], what="Held one to have a subtask")
    assert [c["title"] for c in item_now(server, one["id"])["connections"]] == ["Held two"]
    assert page.errors == []
