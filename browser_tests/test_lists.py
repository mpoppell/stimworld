"""Lists of tasks: dragging between them, swiping on a phone, folding, and the buttons on a row."""
import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, eventually, seed, settle, start_server
from test_actions import add, drag, item_now, today

COVERS = {"TaskList", "TaskSection", "Unplanned", "Today", "AsanaTaskRow"}  # what this file checks, for affected.py


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    """Its own Stimworld, because lists show only so many tasks and the other tests leave some behind."""
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("lists"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def task_row(page, task: dict):
    return page.locator(f'#view li[data-id="{task["id"]}"]').first


def ids_in(page, zone: str) -> list[int]:
    return page.evaluate("z => [...document.querySelectorAll(`#view [data-zone='${z}'] li[data-id]`)].map(l => +l.dataset.id)", zone)


def show(page, server, view: str) -> None:
    if page.viewport_size["width"] > 600:
        page.set_viewport_size({"width": 1280, "height": 2000})  # every list in sight, so nothing scrolls under the hand
    page.goto(f"{server['base']}#/{view}")
    settle(page)


def test_drag_between_sections_of_today(server, page_at):
    first, second = (add(server, t, planned_day=today(server)) for t in ("Focus me", "Finish me"))
    page = page_at("desktop")
    show(page, server, "today")
    drag(page, task_row(page, first), page.locator('#view [data-zone="focus"]'), at=0.8)
    eventually(lambda: item_now(server, first["id"])["focus"], what="the task to be in focus")
    eventually(lambda: first["id"] in ids_in(page, "focus") and first["id"] not in ids_in(page, "today"), what="it to move under Focus")
    drag(page, task_row(page, second), page.locator('#view [data-zone="done"]'), at=0.4)
    eventually(lambda: item_now(server, second["id"])["status"] == "done", what="the task to be done")
    eventually(lambda: second["id"] in ids_in(page, "done") and second["id"] not in ids_in(page, "today"), what="it to move under Done")
    # the list still works after rows have been moved about by hand
    drag(page, task_row(page, first), page.locator('#view [data-zone="upcoming"]'), at=0.5)
    eventually(lambda: not item_now(server, first["id"])["focus"], what="the task to leave Focus")
    assert page.errors == []


def test_a_drop_that_fails_goes_back(server, page_at):
    task = add(server, "Stay put", planned_day=today(server))
    page = page_at("desktop")
    show(page, server, "today")
    page.route("**/api/items/*/markers", lambda r: r.fulfill(status=400, json={"detail": "Not right now"}))
    drag(page, task_row(page, task), page.locator('#view [data-zone="focus"]'), at=0.8)
    expect(page.get_by_role("status").filter(has_text="Not right now")).to_be_visible()
    eventually(lambda: task["id"] in ids_in(page, "today") and task["id"] not in ids_in(page, "focus"), what="the task to go back")
    page.errors.clear()  # the browser notes the refused call


def test_escape_puts_a_dragged_task_back(server, page_at):
    task = add(server, "Never mind", planned_day=today(server))
    page = page_at("desktop")
    show(page, server, "today")
    before = ids_in(page, "today")
    box, goal = task_row(page, task).bounding_box(), page.locator('#view [data-zone="focus"]').bounding_box()
    page.mouse.move(box["x"] + 200, box["y"] + 20)
    page.mouse.down()
    page.mouse.move(goal["x"] + 200, goal["y"] + goal["height"] * 0.8, steps=8)
    page.keyboard.press("Escape")
    page.mouse.up()
    assert ids_in(page, "today") == before
    assert not item_now(server, task["id"])["focus"]
    assert page.errors == []


def test_drag_to_another_stream(server, page_at):
    task = add(server, "Change stream")
    state = api(server["base"], "GET", "state")
    old = task["streams"][0]
    new = next(s["id"] for s in state["streams"] if s["id"] != old and any(s["id"] in i["streams"] for i in state["items"] if i["status"] == "open"))
    page = page_at("desktop")
    show(page, server, "streams")
    drag(page, task_row(page, task), page.locator(f'#view [data-zone="stream:{new}"]'), at=0.7)
    eventually(lambda: item_now(server, task["id"])["streams"] == [new], what="the task to change stream")
    eventually(lambda: task["id"] in ids_in(page, f"stream:{new}") and task["id"] not in ids_in(page, f"stream:{old}"), what="it to change column")
    assert page.errors == []


def test_hold_a_task_over_another_to_connect_them(server, page_at):
    one, two = (add(server, t, planned_day=today(server)) for t in ("Connect one", "Connect two"))
    page = page_at("desktop")
    show(page, server, "today")
    a, b = task_row(page, one).bounding_box(), task_row(page, two).bounding_box()
    page.mouse.move(a["x"] + 200, a["y"] + a["height"] / 2)
    page.mouse.down()
    page.mouse.move(b["x"] + 200, b["y"] + b["height"] / 2, steps=8)
    page.wait_for_timeout(900)
    page.mouse.up()
    expect(page.locator("dialog[open]")).to_contain_text("Connect one")
    assert page.errors == []


@pytest.mark.parametrize("dx, answer", [(260, "done"), (-260, "plan")])
def test_swipe_on_a_phone(server, page_at, dx, answer):
    task = add(server, f"Swipe {answer}", planned_day=today(server))
    page = page_at("phone")
    show(page, server, "today")
    row = task_row(page, task)
    row.scroll_into_view_if_needed()
    box = row.bounding_box()
    x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    row.evaluate("""(li, [x, y, dx]) => {
      const send = (type, at) => li.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 9, pointerType: "touch", clientX: at, clientY: y }));
      send("pointerdown", x);
      for (let n = 1; n <= 8; n++) send("pointermove", x + dx * n / 8);
      send("pointerup", x + dx);
    }""", [x, y, dx])
    if answer == "done":
        eventually(lambda: item_now(server, task["id"])["status"] == "done", what="the swiped task to be done")
    else:
        expect(page.locator("dialog[open]")).to_contain_text("When?")
    assert page.errors == []


def test_the_buttons_and_keys_on_a_row(server, page_at):
    first, second = (add(server, t, planned_day=today(server)) for t in ("Row one", "Row two"))
    page = page_at("desktop")
    show(page, server, "today")
    order = [i for i in ids_in(page, "today") if i in (first["id"], second["id"])]
    top = next(t for t in (first, second) if t["id"] == order[0])
    task_row(page, top).focus()
    page.keyboard.press("Alt+ArrowDown")
    eventually(lambda: [i for i in ids_in(page, "today") if i in order] == order[::-1], what="the keys to move it down")
    eventually(lambda: page.evaluate("document.activeElement.dataset.id") == str(top["id"]), what="it to keep the focus")
    page.keyboard.press("Enter")
    expect(page.locator("#panel")).to_be_visible()
    page.keyboard.press("Escape")
    row = task_row(page, first)
    row.hover()
    row.get_by_role("button", name="Start a pomodoro on this").click()
    row.get_by_role("button", name="Pause the timer").click()
    eventually(lambda: api(server["base"], "GET", "state")["timer"]["status"] == "paused", what="the timer to pause")
    api(server["base"], "POST", "timer/stop")
    row.get_by_role("button", name="Complete Row one").click()
    task = page.locator(f'#view [data-zone="done"] li[data-id="{first["id"]}"]')
    task.get_by_role("button", name="Restore Row one").click()
    eventually(lambda: first["id"] in ids_in(page, "focus"), what="it to come back, in Focus since its pomodoro started")
    assert page.errors == []


def test_unplanned_tasks_can_be_added_to_today(server, page_at):
    task = add(server, "Someday")
    page = page_at("desktop")
    show(page, server, "today")
    page.get_by_role("button", name="Add from unplanned").click()
    more = page.locator(".unplanned, [data-list='unplanned']").get_by_role("button", name="more")
    if more.count():
        more.click()
    page.get_by_role("button", name="Add Someday to today").click()
    eventually(lambda: item_now(server, task["id"])["planned_day"] == today(server), what="it to be planned")
    eventually(lambda: task["id"] in ids_in(page, "today"), what="it to show under Today")
    assert page.errors == []


def test_streams_fold_on_a_phone(server, page_at):
    task = add(server, "Folded away")
    page = page_at("phone")
    show(page, server, "streams")
    column = page.locator(f'#view [data-zone="stream:{task["streams"][0]}"]')
    expect(task_row(page, task)).to_have_count(0)
    column.locator("header").click()
    expect(column.locator("li[data-id]").first).to_be_visible()
    column.locator("header").click()
    expect(column.locator("li[data-id]")).to_have_count(0)
    assert page.errors == []


def test_add_to_a_stream_from_its_column(server, page_at):
    page = page_at("desktop")
    show(page, server, "streams")
    page.get_by_role("button", name="Add a task to").first.click()
    box = page.locator("#quick-input")
    expect(box).to_be_focused()
    assert box.input_value().startswith("#")
    assert page.errors == []
