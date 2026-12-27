"""Picking several tasks and changing them together: Ctrl and Shift clicks, the bar, one undo, a group drag, the Table's boxes, a phone, and Assigned accounts."""
from datetime import date, timedelta

import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, check_page, eventually, seed, settle, start_server
from test_actions import add, drag, item_now, today

COVERS = {"SelectionBar", "TaskList", "TaskRow", "TaskTable", "selection", "drop", "drag", "row-swipe"}
ALL_DAYS = {"sw.weekdays.both": "all"}
POPS = {"X-Remote-User-Id": "u-pops", "X-Remote-User-Display-Name": "Pops"}
EM = {"X-Remote-User-Id": "u-em", "X-Remote-User-Display-Name": "Em"}


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("bulk"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def row(page, task):
    return page.locator(f'#view li[data-id="{task["id"]}"]')


def bar(page):
    return page.get_by_role("toolbar", name="Picked tasks")


def later_day(server, days: int) -> str:
    return str(date.fromisoformat(today(server)) + timedelta(days=days))


def test_pick_with_ctrl_and_shift_then_plan_and_undo(server, page_at):
    day = later_day(server, 3)
    tasks = [add(server, f"Bulk {n}", planned_day=day) for n in range(4)]
    page = page_at("desktop", ALL_DAYS)
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    shown = [int(i) for i in page.locator("#view li[data-id]").evaluate_all("rows => rows.map(r => r.dataset.id)")]
    tasks.sort(key=lambda t: shown.index(t["id"]))  # Shift picks a run as the list shows it
    row(page, tasks[0]).click(modifiers=["ControlOrMeta"])
    expect(bar(page)).to_contain_text("1 picked")
    expect(page.locator("#panel")).to_be_hidden()  # picking isn't opening
    row(page, tasks[2]).click(modifiers=["Shift"])
    expect(bar(page)).to_contain_text("3 picked")
    check_page(page, "bulk-bar")
    bar(page).get_by_role("button", name="Today").click()
    eventually(lambda: [item_now(server, t["id"])["planned_day"] for t in tasks[:3]] == [today(server)] * 3, what="all three planned today")
    assert item_now(server, tasks[3]["id"])["planned_day"] == day
    expect(bar(page)).to_have_count(0)
    page.get_by_role("status").get_by_role("button", name="Undo").click()
    eventually(lambda: [item_now(server, t["id"])["planned_day"] for t in tasks[:3]] == [day] * 3, what="one undo to put all three back")
    assert page.errors == []


def test_escape_ends_picking_and_a_plain_click_then_opens(server, page_at):
    day = later_day(server, 4)
    a, b = add(server, "Esc one", planned_day=day), add(server, "Esc two", planned_day=day)
    page = page_at("desktop", ALL_DAYS)
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    row(page, a).click(modifiers=["ControlOrMeta"])
    row(page, b).click()  # while picking, a click picks too
    expect(bar(page)).to_contain_text("2 picked")
    page.keyboard.press("Escape")
    expect(bar(page)).to_have_count(0)
    row(page, b).click()
    expect(page.locator("#panel")).to_be_visible()


def test_dragging_one_picked_task_moves_them_all(server, page_at):
    here = date.fromisoformat(today(server))
    monday = here - timedelta(days=here.weekday()) + timedelta(days=7)  # next week, all of it ahead
    a, b = add(server, "Group one", planned_day=str(monday)), add(server, "Group two", planned_day=str(monday))
    target = str(monday + timedelta(days=2))
    page = page_at("desktop", ALL_DAYS)
    page.goto(f"{server['base']}#/v/calendar/week/{monday}")
    settle(page)
    row(page, a).click(modifiers=["ControlOrMeta"])
    row(page, b).click(modifiers=["ControlOrMeta"])
    drag(page, row(page, a), page.locator(f'#view [data-zone="day:{target}"]'))
    eventually(lambda: [item_now(server, t["id"])["planned_day"] for t in (a, b)] == [target, target], what="both to move")


def test_the_tables_boxes(server, page_at):
    a, b = add(server, "Table pick one"), add(server, "Table pick two")
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/table")
    settle(page)
    page.get_by_role("checkbox", name="Pick Table pick one").check()
    page.get_by_role("checkbox", name="Pick Table pick two").check()
    expect(bar(page)).to_contain_text("2 picked")
    bar(page).get_by_label("Importance").select_option("high")
    eventually(lambda: [item_now(server, t["id"])["importance"] for t in (a, b)] == ["high", "high"], what="both to be high")
    page.get_by_role("checkbox", name="Pick every task shown").check()
    expect(bar(page)).to_contain_text("picked")
    check_page(page, "bulk-table")
    page.keyboard.press("Escape")


def test_on_a_phone_hold_to_pick(server, page_at):
    day = later_day(server, 5)
    a, b = add(server, "Phone one", planned_day=day), add(server, "Phone two", planned_day=day)
    page = page_at("phone", ALL_DAYS)
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    box = row(page, a).bounding_box()
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.evaluate("""([x, y]) => {
        const el = document.elementFromPoint(x, y).closest('li');
        el.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true, pointerType: 'touch', pointerId: 7, clientX: x, clientY: y, button: 0}));
    }""", [box["x"] + box["width"] / 2, box["y"] + box["height"] / 2])
    page.wait_for_timeout(600)
    page.evaluate("([x, y]) => window.dispatchEvent(new PointerEvent('pointerup', {pointerType: 'touch', pointerId: 7, clientX: x, clientY: y}))",
                  [box["x"] + box["width"] / 2, box["y"] + box["height"] / 2])
    expect(bar(page)).to_contain_text("1 picked")
    row(page, b).click()
    expect(bar(page)).to_contain_text("2 picked")
    check_page(page, "bulk-phone")
    bar(page).get_by_role("button", name="Complete").click()
    eventually(lambda: [item_now(server, t["id"])["status"] for t in (a, b)] == ["done", "done"], what="both done")


def test_an_assigned_account_changes_only_its_own(server, page_at):
    for who in (POPS, EM):
        api(server["base"], "GET", "state", headers=who)
    api(server["base"], "PATCH", "accounts/u-em", {"level": "assigned"}, headers=POPS)
    day = later_day(server, 6)
    mine = add(server, "Em's chore", planned_day=day)
    api(server["base"], "POST", "assign", {"kind": "task", "id": mine["id"], "accounts": ["u-em"]}, headers=POPS)
    page = page_at("desktop", ALL_DAYS, headers=EM)
    page.goto(f"{server['base']}#/v/calendar/day/{day}")
    settle(page)
    row(page, mine).click(modifiers=["ControlOrMeta"])
    expect(bar(page)).to_contain_text("1 picked")
    for hidden in ("Stream", "Importance"):
        expect(bar(page).get_by_label(hidden)).to_have_count(0)
    expect(bar(page).get_by_role("button", name="Archive")).to_have_count(0)
    bar(page).get_by_role("button", name="Today").click()
    eventually(lambda: item_now(server, mine["id"])["planned_day"] == today(server), what="Em's task planned today")
