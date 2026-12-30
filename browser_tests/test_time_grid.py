"""Hours on the Calendar's Day and Week: drag a task onto a time, stretch its block, move it to another day's hours, and go back to a list."""
from datetime import date, timedelta

from playwright.sync_api import expect

from conftest import api, eventually, settle
from test_actions import add, drag, item_now, today

COVERS = {"DayHours", "DayTimeline", "Schedule", "DayColumn", "Week", "drag", "drop", "timegrid"}


TALL = 2700  # a whole day of hours fits: early in the morning the grid starts at midnight, and a drag must stay on screen


def grid(page, day):
    return page.locator(f'[data-zone="time:{day}"]')


def y_of(box, start, end, minute):
    return box["y"] + (minute - start) / (end - start) * box["height"]


def drop_at(page, row, target, minute):
    """Drag a row onto an hours grid, let go at that minute."""
    box = target.bounding_box()
    start, end = int(target.get_attribute("data-from")), int(target.get_attribute("data-to"))
    drag(page, row, target, at=(y_of(box, start, end, minute) - box["y"] + 2) / box["height"])


def test_drag_onto_a_time_and_stretch(server, page_at):
    day = today(server)
    task = add(server, "Write the UAT plan", planned_day=day)
    page = page_at("desktop")
    page.set_viewport_size({"width": 1400, "height": 1300})
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    expect(page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="List")).to_be_checked()  # a list at first
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="Hours").click()
    hours = grid(page, day)
    tall = page.evaluate("document.documentElement.scrollHeight")  # other checks' tasks can push the grid down
    page.set_viewport_size({"width": 1400, "height": max(1300, tall + 100)})  # the row and the grid both on screen for the drag
    at = int(hours.get_attribute("data-to")) - 180  # near the bottom, close to the task list below it
    drop_at(page, page.locator(f'#view li[data-id="{task["id"]}"]').first, hours, at)
    want = f"{at // 60:02d}:{at % 60:02d}"
    eventually(lambda: item_now(server, task["id"])["planned_time"] == want, what=f"the task to get that time ({want}, data-from {hours.get_attribute('data-from')}, data-to {hours.get_attribute('data-to')})")

    block = hours.locator(f'[data-block][data-id="{task["id"]}"]')
    expect(block).to_contain_text("30 min")
    edge = block.get_by_role("separator")
    b = edge.bounding_box()
    page.mouse.move(b["x"] + b["width"] / 2, b["y"] + 3)
    page.mouse.down()
    page.mouse.move(b["x"] + b["width"] / 2, b["y"] + 3 + 30 * 1.3, steps=8)  # 30 minutes more, at 1.3 px a minute
    page.mouse.up()
    eventually(lambda: item_now(server, task["id"])["estimate"] == 60, what="the block stretched to an hour")

    page.reload()
    settle(page)
    expect(grid(page, day)).to_be_visible()  # Hours is remembered
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="List").click()
    expect(grid(page, day)).to_have_count(0)
    assert page.errors == []


def test_on_the_week_a_task_moves_to_another_days_hours(server, page_at):
    now = date.fromisoformat(today(server))
    monday = now - timedelta(days=now.weekday())
    a, b = str(monday + timedelta(days=1)), str(monday + timedelta(days=2))
    task = add(server, "Prep the board pack", planned_day=a)
    page = page_at("desktop")
    page.set_viewport_size({"width": 1700, "height": TALL})
    page.goto(f"{server['base']}#/v/calendar/week/{monday}")
    settle(page)
    page.get_by_role("radiogroup", name="Show each day as").get_by_role("radio", name="Hours").click()
    target = grid(page, b)
    drop_at(page, page.locator(f'#view li[data-id="{task["id"]}"]').first, target, int(target.get_attribute("data-to")) - 120)
    eventually(lambda: item_now(server, task["id"])["planned_day"] == b and item_now(server, task["id"])["planned_time"] is not None,
               what="the task to move to Wednesday at a time")
    assert page.errors == []


def test_stretch_again_and_again(server, page_at):
    """A block's edge can be dragged longer, longer again, then shorter, each saved."""
    day = today(server)
    task = add(server, "Stretch me", planned_day=day, planned_time="10:00", estimate=30)
    page = page_at("desktop")
    page.set_viewport_size({"width": 1400, "height": TALL})
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="Hours").click()
    block = grid(page, day).locator(f'[data-block][data-id="{task["id"]}"]')
    block.scroll_into_view_if_needed()
    for more, want, label in ((30, 60, "1 h"), (30, 90, "1 h 30 min"), (-45, 45, "45 min")):
        b = block.get_by_role("separator").bounding_box()
        page.mouse.move(b["x"] + b["width"] / 2, b["y"] + 3)
        page.mouse.down()
        page.mouse.move(b["x"] + b["width"] / 2, b["y"] + 3 + more * 1.3, steps=8)  # 1.3 px a minute
        page.mouse.up()
        eventually(lambda: item_now(server, task["id"])["estimate"] == want, what=f"the block at {want} min")
        expect(block).to_have_attribute("title", f"Stretch me, {label}")
    assert page.errors == []


def tomorrow(server):
    return (date.fromisoformat(today(server)) + timedelta(days=1)).isoformat()


def slots(page, day):
    return page.locator(f'[data-zone="slot:{day}"]')


def hold_over(page, row, target, at):
    """Pick a row up and hold it over a point down the target, without letting go."""
    row.scroll_into_view_if_needed()
    a, b = row.bounding_box(), target.bounding_box()
    page.mouse.move(a["x"] + a["width"] / 2, a["y"] + a["height"] / 2)
    page.mouse.down()
    page.mouse.move(b["x"] + b["width"] / 2, at, steps=12)
    page.wait_for_timeout(100)


def test_drop_between_rows_in_list(server, page_at):
    day = tomorrow(server)
    for title, at in (("First thing", "10:00"), ("After lunch", "14:00")):
        t = add(server, title, planned_day=day, estimate=30)
        api(server["base"], "PATCH", f"items/{t['id']}", {"planned_time": at})
    loose = add(server, "Fit me in", planned_day=day, estimate=30)
    page = page_at("desktop")
    page.set_viewport_size({"width": 1400, "height": TALL})
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="List").click()
    lst = slots(page, day)
    a, b = (lst.locator("li", has_text=t).bounding_box() for t in ("First thing", "After lunch"))
    hold_over(page, page.locator(f'#view li[data-id="{loose["id"]}"]').first, lst, (a["y"] + a["height"] + b["y"]) / 2)
    expect(lst).to_have_attribute("data-at", "10:30 AM")
    page.mouse.up()
    eventually(lambda: item_now(server, loose["id"])["planned_time"] == "10:30", what="the task between them")
    assert page.errors == []


def test_drop_on_an_empty_list(server, page_at):
    day = (date.fromisoformat(today(server)) + timedelta(days=9)).isoformat()
    loose = add(server, "Only thing", planned_day=day, estimate=30)
    page = page_at("desktop")
    page.set_viewport_size({"width": 1400, "height": 1300})
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="List").click()
    drag(page, page.locator(f'#view li[data-id="{loose["id"]}"]').first, slots(page, day))
    eventually(lambda: item_now(server, loose["id"])["planned_time"] == "09:00", what="the task at nine")
    assert page.errors == []


def test_hours_ghost_has_the_tasks_length(server, page_at):
    day = tomorrow(server)
    task = add(server, "An hour long", planned_day=day, estimate=60)
    page = page_at("desktop")
    page.set_viewport_size({"width": 1400, "height": 1300})
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    page.get_by_role("radiogroup", name="Show the schedule as").get_by_role("radio", name="Hours").click()
    hours = grid(page, day)
    tall = page.evaluate("document.documentElement.scrollHeight")
    page.set_viewport_size({"width": 1400, "height": max(1300, tall + 100)})
    box = hours.bounding_box()
    start, end = int(hours.get_attribute("data-from")), int(hours.get_attribute("data-to"))
    hold_over(page, page.locator(f'#view li[data-id="{task["id"]}"]').first, hours, y_of(box, start, end, 11 * 60 + 2))
    ghost = hours.evaluate("el => parseFloat(getComputedStyle(el, '::before').height)")
    scale = box["height"] / (end - start)
    assert abs(ghost - 60 * scale) < 3, (ghost, 60 * scale)
    expect(hours).to_have_attribute("data-at", "11:00 AM")
    page.mouse.up()
    assert page.errors == []
