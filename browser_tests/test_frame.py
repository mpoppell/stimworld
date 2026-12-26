"""What's around every page: the Home/Work switch, the timer, undo, adding a task, search, filters, and keys."""
import re

import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, eventually, seed, settle, start_server
from test_actions import add, item_now, today

COVERS = {"App", "AppBar", "ContextSwitch", "TimerControls", "QuickAdd", "Toolbar", "Navigation", "Wall"}  # what this file checks, for affected.py


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("frame"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def show(page, server, view: str = "today"):
    page.goto(f"{server['base']}#/{view}")
    settle(page)
    return page


def state(server) -> dict:
    return api(server["base"], "GET", "state")


def test_switch_between_home_and_work(server, page_at):
    page = show(page_at("desktop"), server)
    choices = page.get_by_role("radiogroup", name="Show tasks for")
    choices.get_by_role("radio", name="Work").click()
    expect(choices.get_by_role("radio", name="Work")).to_be_checked()
    assert page.evaluate("document.documentElement.dataset.context") == "work"
    page.get_by_role("button", name="Chosen by hand: more").click()
    expect(page.get_by_text("Chosen by hand. Auto would show")).to_be_visible()
    page.locator("#view").click(position={"x": 5, "y": 5})  # a click elsewhere closes it
    expect(page.get_by_text("Chosen by hand. Auto would show")).to_have_count(0)
    page.get_by_role("button", name="Chosen by hand: more").click()
    page.get_by_role("button", name="Back to auto").click()
    expect(page.get_by_role("button", name="Chosen automatically: why")).to_be_visible()
    page.keyboard.press("b")
    expect(choices.get_by_role("radio", name="Both")).to_be_checked()
    assert page.errors == []


def test_switch_on_a_phone(server, page_at):
    page = show(page_at("phone"), server)
    page.get_by_role("button", name=re.compile("^Showing")).click()
    page.get_by_role("menuitemradio", name="Home").click()
    expect(page.get_by_role("button", name=re.compile("^Showing Home, chosen by hand"))).to_be_visible()
    expect(page.get_by_role("menu")).to_have_count(0)
    page.get_by_role("button", name=re.compile("^Showing")).click()
    page.get_by_role("menuitemradio", name="Both").click()
    expect(page.get_by_role("button", name=re.compile("^Showing Both"))).to_be_visible()
    assert page.errors == []


def test_timer_runs_pauses_and_stops(server, page_at):
    page = show(page_at("desktop"), server)
    page.get_by_role("button", name=re.compile("pomodoro", re.I)).click()
    clock = page.get_by_role("banner").get_by_text(re.compile(r"^\d+:\d\d$"))
    first = clock.inner_text()
    eventually(lambda: clock.inner_text() != first, what="the clock to move")
    page.get_by_role("button", name="Pause").first.click()
    expect(page.get_by_role("banner").get_by_text(re.compile("paused"))).to_be_visible()
    page.keyboard.press("p")
    expect(page.get_by_role("banner").get_by_role("button", name="Pause")).to_be_visible()
    page.get_by_role("banner").get_by_role("button", name="Stop").click()
    expect(page.get_by_role("button", name="Pomodoro")).to_be_visible()
    assert page.errors == []


def test_add_a_task_with_a_preview(server, page_at):
    page = show(page_at("desktop"), server)
    page.keyboard.press("n")
    box = page.get_by_label("Add a task", exact=True).and_(page.locator("input"))
    expect(box).to_be_focused()
    box.fill("Book the hall ! friday")
    preview = page.locator("form [aria-live]")
    expect(preview).to_contain_text("High")
    # an update from elsewhere leaves what's typed alone
    add(server, "From another device", planned_day=today(server))
    expect(page.locator("#view").get_by_text("From another device")).to_be_visible()
    expect(box).to_have_value("Book the hall ! friday")
    expect(box).to_be_focused()
    page.keyboard.press("Enter")
    expect(page.get_by_role("status").filter(has_text="Added Book the hall")).to_be_visible()
    expect(box).to_have_value("")
    expect(preview).to_have_text("")
    made = next(i for i in state(server)["items"] if i["title"] == "Book the hall")
    assert made["importance"] == "high" and made["planned_day"]
    box.fill("Water the basil")  # nothing said about when, so it's for today
    page.keyboard.press("Enter")
    eventually(lambda: any(i["title"] == "Water the basil" and i["planned_day"] == today(server) for i in state(server)["items"]), what="the task to be added for today")
    assert page.errors == []


def test_add_box_on_a_phone_shows_when_asked_for(server, page_at):
    page = show(page_at("phone"), server)
    box = page.get_by_label("Add a task", exact=True).and_(page.locator("input"))
    expect(box).not_to_be_visible()
    page.get_by_role("button", name="Add a task", exact=True).locator("visible=true").click()
    expect(box).to_be_focused()
    page.locator("#view h2").first.click()
    expect(box).not_to_be_visible()
    assert page.errors == []


def test_search_filter_and_order(server, page_at):
    near, far = add(server, "Zebra crossing", planned_day=today(server)), add(server, "Yak shaving", planned_day=today(server))
    api(server["base"], "PATCH", f"items/{far['id']}", {"importance": "critical"})
    page = show(page_at("desktop"), server)
    page.keyboard.press("/")
    search = page.get_by_role("searchbox", name="Search")
    expect(search).to_be_focused()
    search.fill("zebra")
    expect(page.locator("#view").get_by_text("Zebra crossing")).to_be_visible()
    expect(page.locator("#view").get_by_text("Yak shaving")).to_have_count(0)
    expect(search).to_be_focused()
    search.fill("")
    page.get_by_role("button", name="Filter and sort").click()
    page.get_by_role("group", name="Show", exact=True).get_by_role("button", name="Focus").click()
    expect(page.locator("#view").get_by_text("Zebra crossing")).to_have_count(0)
    page.get_by_role("button", name=re.compile("^Focus")).last.wait_for()
    page.get_by_role("radiogroup", name="Order").get_by_role("radio", name="Priority").click()
    page.get_by_role("group", name="Show", exact=True).get_by_role("button", name="All open").click()
    ids = lambda: page.evaluate("[...document.querySelectorAll('#view li[data-id]')].map(l => +l.dataset.id)")
    eventually(lambda: ids().index(far["id"]) < ids().index(near["id"]), what="the critical task to come first")
    page.reload()
    settle(page)
    page.get_by_role("button", name="by priority").click()  # the order is remembered on this device
    page.get_by_role("button", name="Show all, my order").click()
    expect(page.get_by_role("button", name="Filter and sort")).to_be_visible()
    assert page.errors == []


def test_undo_by_button_and_by_key(server, page_at):
    task = add(server, "Undo me", planned_day=today(server))
    page = show(page_at("desktop"), server)
    done = lambda: item_now(server, task["id"])["status"] == "done"
    for undo in (lambda: page.get_by_role("banner").get_by_role("button", name=re.compile("^Undo")).click(), lambda: page.keyboard.press("Control+z")):
        page.get_by_role("button", name="Complete Undo me").first.click()
        eventually(done, what="the task to be done")
        expect(page.get_by_role("banner").get_by_role("button", name=re.compile("^Undo"))).to_be_visible()
        undo()
        eventually(lambda: not done(), what="the task to be open again")
    assert page.errors == []


def test_keys_move_between_pages(server, page_at):
    page = show(page_at("desktop"), server)
    for key, title in (("2", "Board"), ("3", "Table"), ("4", "Blueprint"), ("1", "Calendar")):  # 1 to 9: the tabs, in order
        page.keyboard.press(key)
        expect(page.get_by_role("heading", level=1)).to_have_text(title)
        expect(page.get_by_role("tablist", name="View tabs").get_by_role("tab", selected=True)).to_have_text(title)
    page.goto(f"{server['base']}#/display")
    expect(page.get_by_role("banner")).not_to_be_visible()
    page.keyboard.press("Escape")
    expect(page.get_by_role("banner")).to_be_visible()
    assert page.errors == []


def test_the_top_bar_slips_away_on_a_phone(server, page_at):
    for n in range(12):
        add(server, f"Filler {n}", planned_day=today(server))
    page = show(page_at("phone"), server)
    bar = page.get_by_role("banner")
    top = lambda: bar.bounding_box()["y"]
    page.evaluate("scrollTo(0, 200)")
    page.evaluate("scrollTo(0, 400)")
    eventually(lambda: top() < 0, what="the bar to slip away")
    page.evaluate("scrollTo(0, 300)")
    eventually(lambda: top() == 0, what="the bar to come back")
    assert page.errors == []


@pytest.mark.parametrize("timer", ["idle", "running", "waiting"])
def test_the_top_bar_fits_a_phone_with_something_to_undo(server, page_at, timer):
    base = server["base"]
    task = api(base, "POST", "items", {"title": f"Undo me {timer}", "context": "home"})["item"]
    api(base, "POST", f"items/{task['id']}/complete", {})
    api(base, "POST", "context", {"context": "home"})
    if timer != "idle":
        api(base, "POST", "timer/start", {"mode": "pomodoro"})
    page = page_at("phone")
    if timer == "waiting":  # a round only ends after minutes, so say it has
        def ended(route):
            state = route.fetch().json()
            route.fulfill(json={**state, "timer": {**state["timer"], "status": "waiting", "next": "short_break"}})
        page.route("**/api/state*", ended)
    page.goto(base)
    settle(page)
    try:
        expect(page.get_by_role("button", name=re.compile("^Undo: "))).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth") <= 390
        if timer == "idle":
            page.get_by_role("button", name=re.compile("pomodoro", re.I)).click()
            eventually(lambda: api(base, "GET", "state")["timer"]["status"] == "running", what="the pomodoro to start")
    finally:
        api(base, "POST", "timer/stop", {})
        api(base, "POST", "context", {"context": "both"})
