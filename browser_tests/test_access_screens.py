"""What each Home Assistant account sees on screen: nothing yet, only what's assigned to it, or everything."""
import pytest
from playwright.sync_api import expect

from conftest import api, check_page, eventually, open_panel, settle

COVERS = {"CurrentPage", "Navigation", "TaskSheet", "AccessFields", "AccountsCard", "AppBar", "Blueprint", "BlueprintTree", "ThingSheet", "ThingCard", "access", "Toolbar", "QuickAdd", "TaskConnections", "Connect"}  # what this file checks, for affected.py

POPS = {"X-Remote-User-Id": "u-pops", "X-Remote-User-Display-Name": "Pops"}
EM = {"X-Remote-User-Id": "u-em", "X-Remote-User-Display-Name": "Em"}
NEW = {"X-Remote-User-Id": "u-guest", "X-Remote-User-Display-Name": "Guest"}


def accounts(server):
    """Pops opens Stimworld first (Everything), then Em and a guest (Nothing); Pops gives Em Assigned."""
    for who in (POPS, EM, NEW):
        api(server["base"], "GET", "state", headers=who)
    api(server["base"], "PATCH", "accounts/u-em", {"level": "assigned"}, headers=POPS)


@pytest.fixture
def task(server):
    """Tasks planned for today, deleted afterwards so they don't crowd the other checks' days (the server is shared)."""
    made = []

    def make(title):
        state = api(server["base"], "GET", "state")
        made.append(api(server["base"], "POST", "items", {"title": title, "planned_day": state["today"], "context": "home"})["item"])
        return made[-1]

    yield make
    for t in made:
        api(server["base"], "POST", f"items/{t['id']}/delete")


def test_an_account_without_access_is_told_so(server, page_at):
    accounts(server)
    page = page_at("phone", headers=NEW)
    page.goto(f"{server['base']}#/today")
    expect(page.get_by_role("heading", name="Guest, you don't have access to Stimworld yet")).to_be_visible()
    expect(page.get_by_role("navigation")).to_have_count(0)
    assert page.errors == []


def test_an_assigned_account_sees_and_finishes_only_its_task(server, page_at, task):
    accounts(server)
    mine, other = task("Water the ferns"), task("Pops's plan")
    api(server["base"], "POST", "assign", {"kind": "task", "id": mine["id"], "accounts": ["u-em"]}, headers=POPS)
    page = page_at("desktop", headers=EM)
    page.goto(f"{server['base']}#/today")
    settle(page)
    expect(page.get_by_text("Water the ferns").first).to_be_visible()
    expect(page.get_by_text("Pops's plan")).to_have_count(0)
    nav = page.get_by_role("navigation", name="Views").first
    expect(nav.get_by_role("link", name="Settings")).to_have_count(0)
    expect(nav.get_by_role("link", name="Views")).to_be_visible()
    expect(page.get_by_role("tablist", name="View tabs").get_by_role("tab")).to_have_text(["Calendar", "Blueprint"])
    open_panel(page, mine["id"])
    panel = page.locator("#panel")
    expect(panel.get_by_role("button", name="Delete")).to_have_count(0)
    panel.get_by_role("button", name="Complete").click()
    eventually(lambda: api(server["base"], "GET", "state", headers=POPS) and next(
        i for i in api(server["base"], "GET", "state")["items"] if i["id"] == mine["id"])["status"] == "done", what="the task to be done")
    page.goto(f"{server['base']}#/settings")  # a page it can't use shows Today instead
    settle(page)
    expect(page.get_by_text("Accounts")).to_have_count(0)
    assert other["id"] not in [i["id"] for i in api(server["base"], "GET", "state", headers=EM)["items"]]
    assert page.errors == []


def test_everything_assigns_a_task_and_sets_levels(server, page_at, task):
    accounts(server)
    job = task("Sweep the deck")
    page = page_at("desktop", headers=POPS)
    page.goto(f"{server['base']}#/today")
    settle(page)
    open_panel(page, job["id"])
    page.locator("#panel").get_by_role("group", name="Assigned to").get_by_role("button", name="Em").click()
    eventually(lambda: "u-em" in next(i for i in api(server["base"], "GET", "state", headers=POPS)["items"] if i["id"] == job["id"])["assigned"],
               what="the task to be assigned to Em")
    page.goto(f"{server['base']}#/settings")
    settle(page)
    page.get_by_role("button", name="Accounts").first.click()
    page.get_by_role("radiogroup", name="What Guest sees").get_by_role("radio", name="Assigned").click()
    eventually(lambda: {a["user_id"]: a["level"] for a in api(server["base"], "GET", "state", headers=POPS)["accounts"]}["u-guest"] == "assigned",
               what="the guest to be Assigned")
    assert page.errors == []


def test_an_assigned_account_sees_its_things_in_the_blueprint_without_changing_them(server, page_at, task):
    accounts(server)
    base = server["base"]
    mine = task("Feed the fish")
    lounge = api(base, "POST", "things", {"kind": "room", "name": "Fish lounge"}, headers=POPS)["thing"]
    tank = api(base, "POST", "things", {"name": "Fish tank", "parent_id": lounge["id"]}, headers=POPS)["thing"]
    api(base, "POST", "connections", {"kind": "connected", "a": {"kind": "task", "id": mine["id"]}, "b": {"kind": "thing", "id": tank["id"]}}, headers=POPS)
    api(base, "POST", "assign", {"kind": "task", "id": mine["id"], "accounts": ["u-em"]}, headers=POPS)
    page = page_at("desktop", headers=EM)
    page.goto(f"{base}#/blueprint")
    settle(page)
    expect(page).to_have_url(f"{base}#/v/blueprint")
    expect(page.get_by_role("tablist", name="View tabs").get_by_role("tab", name="Blueprint")).to_have_attribute("aria-current", "page")
    tree = page.get_by_role("tree", name="Blueprint")
    expect(tree).to_contain_text("Fish lounge")
    expect(tree).not_to_contain_text("Drill")  # Pops's things it has no task for stay out
    for name in ("Add", "Rules", "Connect Fish lounge"):
        expect(page.get_by_role("button", name=name, exact=True)).to_have_count(0)
    expect(page.get_by_role("radio", name="Table")).to_have_count(0)
    tree.get_by_role("button", name="Fish lounge").first.click()
    panel = page.locator("#panel")
    expect(panel).to_contain_text("Fish lounge")
    expect(panel.get_by_role("textbox")).to_have_count(0)
    for name in ("Delete", "Connect", "Add inside"):
        expect(panel.get_by_role("button", name=name, exact=True)).to_have_count(0)
    check_page(page, "assigned-blueprint", width=True)
    assert page.errors == []


def test_an_assigned_account_adds_a_task_and_connects_it(server, page_at, task):
    accounts(server)
    base = server["base"]
    mine = task("Clean the fish tank")
    tank = api(base, "POST", "things", {"name": "Big fish tank"}, headers=POPS)["thing"]
    api(base, "POST", "connections", {"kind": "connected", "a": {"kind": "task", "id": mine["id"]}, "b": {"kind": "thing", "id": tank["id"]}}, headers=POPS)
    api(base, "POST", "assign", {"kind": "task", "id": mine["id"], "accounts": ["u-em"]}, headers=POPS)
    page = page_at("desktop", headers=EM)
    page.goto(f"{base}#/today")
    settle(page)
    page.get_by_label("Add a task").fill("Buy tank filters")
    page.get_by_label("Add a task").press("Enter")
    added = eventually(lambda: next((i for i in api(base, "GET", "state", headers=EM)["items"] if i["title"] == "Buy tank filters"), None), what="the new task")
    assert added["assigned"] == ["u-em"]
    open_panel(page, added["id"])
    page.locator("#panel").get_by_role("button", name="Connect", exact=True).click()
    dlg = page.locator("dialog[open]")
    dlg.get_by_label("Search tasks, things and meetings").fill("tank")
    expect(dlg.get_by_role("button", name="New thing “tank” (wish list)")).to_have_count(0)  # it connects to what's there
    dlg.get_by_role("button", name="Big fish tank").click()
    eventually(lambda: any(r["end"]["title"] == "Big fish tank" for g in api(base, "GET", f"outline/task/{added['id']}", headers=EM)["groups"] for r in g["rows"]),
               what="the connection")
    expect(page.locator("#panel")).to_contain_text("Big fish tank")
    assert page.errors == []
    api(base, "POST", f"items/{added['id']}/delete", headers=POPS)
