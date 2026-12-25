"""The Blueprint: the home's places and things as a tree and as a table, saved ways of looking at them, and rules that add tasks."""
import re

import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, check_page, eventually, seed, settle, start_server
from test_actions import add

COVERS = {"Blueprint", "BlueprintTree", "BlueprintTable", "ViewsMenu", "Rules", "RuleForm", "TableFields", "ColumnMenu", "ThingCell", "CellCard"}  # what this file checks, for affected.py


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("blueprint"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    base = server["base"]
    garage = next(t for t in things(server) if t["name"] == "Garage")
    server["saw"] = api(base, "POST", "things", {"name": "Saw", "parent_id": garage["id"], "status": "wishlist", "details": {"cost": 250}})["thing"]
    server["fern"] = api(base, "POST", "things", {"name": "Fern", "kind": "plant", "details": {"botanical_name": "Asplenium", "cost": 20}})["thing"]
    server["mower"] = api(base, "POST", "things", {"name": "Mower", "details": {
        "cost": 1200, "purchase_date": "2026-01-02", "link": "https://example.com/mower", "notes": "Two stroke"}})["thing"]
    api(base, "POST", "ties", {"from_id": server["mower"]["id"], "to_id": server["seed"]["drill"]["id"], "kind": "connects_via"})
    yield server
    proc.terminate()
    proc.wait(10)


def things(server):
    return api(server["base"], "GET", "state")["register"]["things"]


def thing(server, name):
    return next(t for t in things(server) if t["name"] == name)


def opened(page_at, server, mode="tree", width="desktop"):
    page = page_at(width, {"sw-bp-mode": mode})
    page.goto(f"{server['base']}#/blueprint")
    settle(page)
    expect(page.get_by_role("button", name="Rules", exact=True)).to_be_visible()
    return page


def place(page, name):
    """One line of the tree, without what's inside it."""
    return page.get_by_role("button", name=re.compile(f"^{name}")).locator("xpath=ancestor::*[@tabindex='0'][1]")


def names(page):
    """The table's first column, top to bottom, without the groups' headings."""
    return page.locator("tbody td:first-child").all_inner_texts()


def column(page, label):
    page.locator("thead").get_by_role("button", name=label, exact=True).click()
    menu = page.get_by_role("dialog", name=f"{label} column")
    expect(menu).to_be_visible()
    return menu


@pytest.mark.parametrize("width", ["phone", "desktop"])
def test_the_tree_opens_and_searches(server, page_at, width):
    page = opened(page_at, server, width=width)
    tree = page.get_by_role("tree")
    expect(tree.get_by_text("Garage")).to_have_count(0)
    place(page, "Unit 1").click(position={"x": 12, "y": 20})
    expect(tree.get_by_text("Garage")).to_be_visible()
    place(page, "Garage").focus()
    page.keyboard.press("Enter")
    expect(tree.get_by_text("Drill", exact=True)).to_be_visible()
    expect(tree.get_by_text("Saw", exact=True)).to_have_count(0)
    page.get_by_role("button", name="Wish list").click()
    expect(tree.get_by_text("Saw", exact=True)).to_be_visible()
    expect(place(page, "Saw")).to_contain_text("Wish list")
    page.get_by_role("button", name="Wish list").first.click()
    place(page, "Garage").focus()
    page.keyboard.press(" ")
    expect(tree.get_by_text("Drill", exact=True)).to_have_count(0)

    find = page.get_by_label("Find a place or thing")
    find.click()
    page.keyboard.type("dril")  # one letter at a time, keeping its place
    expect(find).to_have_value("dril")
    expect(tree.get_by_text("Drill", exact=True)).to_be_visible()
    expect(tree.get_by_text("Garage")).to_be_visible()
    expect(tree.get_by_text("Mower")).to_have_count(0)
    find.fill("two stroke")
    expect(tree.get_by_text("Mower")).to_be_visible()
    find.fill("zzz")
    expect(page.get_by_text("Nothing matches.")).to_be_visible()
    assert page.errors == []


def test_an_opened_thing(server, page_at):
    page = opened(page_at, server)
    tree = page.get_by_role("tree")
    place(page, "Mower").click(position={"x": 12, "y": 20})
    expect(tree).to_contain_text("$1,200")
    expect(tree).to_contain_text(re.compile("Jan 2|2 Jan"))
    expect(tree).to_contain_text("Two stroke")
    expect(tree.get_by_role("link", name="Open")).to_have_attribute("href", "https://example.com/mower")
    tree.get_by_label("Add a task for Mower").fill("Sharpen the blade")
    page.keyboard.press("Enter")
    expect(tree.locator("[data-tasks]")).to_contain_text("Sharpen the blade")
    expect(tree.get_by_label("1 open task")).to_be_visible()
    expect(tree.get_by_label("Add a task for Mower")).to_have_value("")

    tree.get_by_role("button", name="Connections", exact=True).click()
    expect(page.locator("dialog[open]")).to_be_visible()
    page.keyboard.press("Escape")
    tree.get_by_role("button", name="Connect", exact=True).click()
    expect(page.locator("dialog[open]")).to_be_visible()
    page.keyboard.press("Escape")
    tree.get_by_role("button", name="Connect Mower").click()
    expect(page.locator("dialog[open]")).to_be_visible()
    page.keyboard.press("Escape")

    tree.get_by_role("button", name="Connects via: Drill").click()  # opens the tree down to it
    expect(tree.get_by_label("Add a task for Drill")).to_be_visible()
    tree.get_by_role("button", name=re.compile("^Mower")).first.click()
    expect(page.locator("#panel").get_by_label("Name", exact=True)).to_have_value("Mower")
    assert page.errors == []


def test_the_table_edits_in_place(server, page_at):
    page = opened(page_at, server, "table")
    page.get_by_label("Cost ($) of Fern").fill("35")
    page.keyboard.press("Enter")
    eventually(lambda: str(thing(server, "Fern")["details"].get("cost")) in ("35", "35.0"), what="the cost")
    page.get_by_label("Supplier of Fern").fill("Bunnings")
    page.get_by_label("Supplier of Mower").click()
    eventually(lambda: thing(server, "Fern")["details"].get("supplier") == "Bunnings", what="the supplier")
    page.get_by_label("Supplier of Fern").fill("")
    page.keyboard.press("Enter")
    eventually(lambda: not thing(server, "Fern")["details"].get("supplier"), what="no supplier")
    line = page.locator("tbody tr").filter(has=page.get_by_role("button", name="Fern"))
    line.locator("select").nth(2).select_option("lent")
    eventually(lambda: thing(server, "Fern")["status"] == "lent", what="the status")
    garage = thing(server, "Garage")["id"]
    line.locator("select").nth(1).select_option(str(garage))
    eventually(lambda: thing(server, "Fern")["parent_id"] == garage, what="the place")
    line.locator("select").nth(1).select_option("")
    eventually(lambda: not thing(server, "Fern")["parent_id"], what="no place")
    api(server["base"], "PATCH", f"things/{server['fern']['id']}", {"status": "owned"})
    page.get_by_role("button", name="Fern").click()
    expect(page.locator("#panel").get_by_label("Name", exact=True)).to_have_value("Fern")
    assert page.errors == []


def test_the_table_sorts_filters_and_groups(server, page_at):
    page = opened(page_at, server, "table")
    page.get_by_label("Group by").select_option("none")
    column(page, "Cost ($)").get_by_role("button", name="9 → 1").click()
    expect(page.get_by_role("columnheader", name="Cost ($)")).to_have_attribute("aria-sort", "descending")
    assert names(page)[:2] == ["Mower", "Fern"]  # those without a cost come last either way
    column(page, "Cost ($)").get_by_role("button", name="1 → 9").click()
    assert names(page)[:2] == ["Fern", "Mower"]
    column(page, "Name").get_by_role("button", name="A → Z").click()
    assert names(page) == sorted(names(page), key=str.lower)

    menu = column(page, "Cost ($)")
    menu.locator("select").select_option("gt")
    menu.get_by_label("Filter value").fill("100")
    page.keyboard.press("Enter")
    expect(menu).to_have_count(0)
    assert names(page) == ["Mower"]
    page.get_by_role("button", name="Cost ($) > 100").click()
    expect(page.get_by_role("button", name="Cost ($) > 100")).to_have_count(0)

    menu = column(page, "Kind")
    menu.get_by_label("Plant").check()
    menu.get_by_label("Room").check()
    menu.get_by_role("button", name="Apply").click()
    assert names(page) == ["Fern", "Garage"]
    menu = column(page, "Kind")
    expect(menu.get_by_label("Plant")).to_be_checked()
    menu.get_by_role("button", name="Clear").click()
    assert len(names(page)) > 2
    menu = column(page, "Status")  # asking for a status shows it, even when the wish list is off
    menu.get_by_label("Wish list").check()
    menu.get_by_role("button", name="Apply").click()
    assert names(page) == ["Saw"]
    page.get_by_role("button", name="Status is any of Wish list").click()

    column(page, "Kind").get_by_role("button", name="Group by this").click()
    expect(page.locator("tbody th").filter(has_text="Plant")).to_contain_text("1")
    column(page, "Kind").get_by_role("button", name="Stop grouping").click()
    expect(page.locator("tbody th")).to_have_count(0)
    page.get_by_label("Find a place or thing").fill("zzz")
    expect(page.get_by_text("Nothing matches.")).to_be_visible()
    page.get_by_label("Find a place or thing").fill("")
    menu = column(page, "Kind")
    page.keyboard.press("Escape")
    expect(menu).to_have_count(0)
    menu = column(page, "Kind")
    page.mouse.click(5, 795)
    expect(menu).to_have_count(0)
    assert page.errors == []


def test_counts_in_the_table_show_it_in_the_tree(server, page_at):
    task = add(server, "Oil it")
    api(server["base"], "POST", f"items/{task['id']}/where", {"thing_id": server["seed"]["drill"]["id"]})
    page = opened(page_at, server, "table")
    line = page.locator("tbody tr").filter(has=page.get_by_role("button", name="Drill"))
    line.get_by_role("button", name="1", exact=True).click()
    expect(page.get_by_role("tree").get_by_text("Oil it")).to_be_visible()
    assert page.errors == []


def test_columns_hide_move_and_get_names(server, page_at):
    base = server["base"]
    page = opened(page_at, server, "table")
    heads = lambda: page.locator("thead th").all_inner_texts()
    column(page, "Supplier").get_by_role("button", name="Hide").click()
    expect(page.get_by_role("columnheader", name="Supplier")).to_have_count(0)
    page.get_by_role("button", name="Fields").click()
    dlg = page.locator("dialog[open]")
    dlg.get_by_label("Supplier").check()
    page.keyboard.press("Escape")
    expect(page.get_by_role("columnheader", name="Supplier")).to_have_count(1)

    page.get_by_role("columnheader", name="Status").drag_to(page.get_by_role("columnheader", name="Kind"))
    eventually(lambda: [h.strip() for h in heads()][1:3] == ["Status", "Kind"], what="the column to move")
    page.reload()
    settle(page)
    assert [h.strip() for h in heads()][1:3] == ["Status", "Kind"]

    menu = column(page, "Supplier")
    menu.get_by_label("Column name").last.fill("Shop")
    page.keyboard.press("Enter")
    eventually(lambda: api(base, "GET", "state")["register"]["labels"].get("supplier") == "Shop", what="the name")
    page.keyboard.press("Escape")
    column(page, "Shop").get_by_role("button", name="Back to “Supplier”").click()
    expect(page.get_by_role("columnheader", name="Supplier")).to_have_count(1)
    assert page.errors == []


def test_your_own_field(server, page_at):
    base = server["base"]
    page = opened(page_at, server, "table")
    fields = lambda: {f["label"]: f for f in api(base, "GET", "state")["register"]["fields"]}
    page.get_by_role("button", name="Fields").click()
    dlg = page.locator("dialog[open]")
    dlg.get_by_role("button", name="Add field").click()
    expect(page.get_by_text("Give the field a name")).to_be_visible()
    dlg.get_by_label("Name", exact=True).fill("Condition")
    dlg.get_by_role("combobox", name="Type", exact=True).select_option("select")
    dlg.get_by_label("Choices, separated by commas").fill("Good, Worn")
    dlg.get_by_role("button", name="Add field").click()
    expect(dlg.get_by_role("checkbox", name=re.compile("^Condition"))).to_be_checked()
    page.keyboard.press("Escape")
    line = page.locator("tbody tr").filter(has=page.get_by_role("button", name="Mower"))
    line.locator("select").last.select_option("Worn")
    key = fields()["Condition"]["key"]
    eventually(lambda: thing(server, "Mower")["details"].get(key) == "Worn", what="the choice")

    menu = column(page, "Condition")
    menu.get_by_label("Choices, separated by commas").fill("Good, Worn, Broken")
    page.keyboard.press("Enter")
    menu.get_by_label("Choices, separated by commas").blur()
    eventually(lambda: "Broken" in fields()["Condition"]["choices"], what="the choices")
    menu.get_by_role("combobox", name="Type", exact=True).select_option("text")
    eventually(lambda: fields()["Condition"]["type"] == "text", what="the type")
    expect(menu).to_have_count(0)
    page.once("dialog", lambda d: d.accept())
    column(page, "Condition").get_by_role("button", name="Delete field").click()
    expect(page.get_by_role("columnheader", name="Condition")).to_have_count(0)
    assert "Condition" not in fields() and page.errors == []


def test_saved_views(server, page_at):
    base = server["base"]
    views = lambda: api(base, "GET", "state")["register"]["views"]
    page = opened(page_at, server, "table")
    page.get_by_label("Group by").select_option("none")
    page.get_by_label("Find a place or thing").fill("mower")
    page.get_by_role("button", name="Views", exact=True).click()
    menu = page.get_by_role("dialog", name="Saved views")
    menu.get_by_label("New view name").fill("Machines")
    page.keyboard.press("Enter")
    expect(menu).to_have_count(0)
    machines = page.get_by_title("Saved views")
    expect(machines).to_have_text("Machines")
    assert views()[0]["setup"]["search"] == "mower" and views()[0]["setup"]["table"]["group"] == "none"

    page.get_by_label("Find a place or thing").fill("fern")
    expect(machines).to_have_text("Machines •")
    machines.click()
    menu.get_by_role("button", name="Update Machines").click()
    expect(machines).to_have_text("Machines")
    assert views()[0]["setup"]["search"] == "fern"
    machines.click()
    menu.get_by_role("button", name="Leave this view").click()
    page.get_by_role("radio", name="Tree").click()
    page.get_by_label("Find a place or thing").fill("")
    page.get_by_role("button", name="Views", exact=True).click()
    menu.get_by_role("button", name=re.compile("^Machines")).click()
    expect(page.get_by_label("Find a place or thing")).to_have_value("fern")
    assert names(page) == ["Fern"]

    page.once("dialog", lambda d: d.accept("Garden"))
    machines.click()
    menu.get_by_role("button", name="Rename Machines").click()
    garden = page.get_by_role("button", name="Garden", exact=True)
    expect(garden).to_be_visible()
    page.once("dialog", lambda d: d.accept())
    garden.click()
    menu.get_by_role("button", name="Delete Garden").click()
    expect(page.get_by_role("button", name="Views", exact=True)).to_be_visible()
    assert views() == [] and page.errors == []


def test_rules(server, page_at):
    base = server["base"]
    rules = lambda: api(base, "GET", "state")["rules"]
    page = opened(page_at, server)
    page.get_by_role("button", name="Rules", exact=True).click()
    dlg = page.locator("dialog[open]")
    dlg.get_by_role("button", name="Get lent things back").click()
    expect(dlg).to_contain_text("When something is lent, add “Get {thing} back from {person}”, due 2 weeks later.")
    dlg.get_by_label("Name", exact=True).fill("")
    dlg.get_by_role("button", name="Add rule").click()
    expect(page.get_by_text("Give the rule a name")).to_be_visible()
    dlg.get_by_label("Name", exact=True).fill("Bring it home")
    dlg.get_by_label("Due after").fill("1")
    dlg.get_by_role("combobox", name="Unit", exact=True).select_option("months")
    dlg.get_by_label("Only at or inside (optional)").select_option(label=next(
        o for o in dlg.get_by_label("Only at or inside (optional)").locator("option").all_inner_texts() if "Garage" in o))
    dlg.get_by_role("button", name="Add rule").click()
    expect(dlg).to_contain_text("When something at Garage is lent, add “Get {thing} back from {person}”, due 1 month later.")
    dlg.get_by_role("switch", name="Bring it home on").click(force=True)
    eventually(lambda: not rules()[0]["on"], what="the rule to go off")

    dlg.get_by_role("button", name="Edit Bring it home").click()
    dlg.get_by_role("combobox", name="When", exact=True).select_option("task_done")
    dlg.get_by_label("Only tasks with these words (optional)").fill("Prune")
    dlg.get_by_text("Add the same task again (a repeat)").click()
    expect(dlg.get_by_label("Task to add")).to_have_count(0)
    dlg.get_by_role("button", name="Save rule").click()
    expect(dlg).to_contain_text("When a task with “Prune” at Garage is completed, add the same task again, due 1 month later.")
    dlg.get_by_role("button", name="Edit Bring it home").click()
    dlg.get_by_role("button", name="Back").click()
    page.once("dialog", lambda d: d.accept())
    dlg.get_by_role("button", name="Delete Bring it home").click()
    expect(dlg.get_by_text("Bring it home", exact=True)).to_have_count(0)
    assert rules() == []
    page.keyboard.press("Escape")
    expect(dlg).to_have_count(0)
    assert page.errors == []


def test_the_table_on_a_phone(server, page_at):
    """Item 20: one row of controls, a narrow pinned name, and cells that open a card to change one field."""
    page = opened(page_at, server, "table", "phone")
    tools = page.get_by_role("toolbar", name="Table tools")
    boxes = [tools.get_by_role(role, name=name, exact=True).first.bounding_box() for role, name in
             (("radiogroup", "Show as"), ("button", "Add a place or thing"), ("combobox", "Group by"), ("button", "Fields"), ("button", "Rules"))]
    assert len({round(b["y"] + b["height"] / 2) for b in boxes}) == 1, boxes  # all on one row
    first = page.locator("tbody tr:not([class*=heading])").first
    name = first.locator("td").first.bounding_box()
    assert name["width"] <= 150, name
    assert first.bounding_box()["height"] >= 48
    seen = [c for c in page.locator("thead th").all() if (b := c.bounding_box()) and b["x"] + b["width"] / 2 < 390]
    assert len(seen) >= 3, "at least three columns fit"
    assert page.locator("tbody select, tbody input").count() == 0  # nothing changes by accident while scrolling
    check_page(page, "blueprint-table-phone", width=True)
    # tapping a cell opens a card that changes just that field
    page.get_by_role("button", name="Change In of Fern").click()
    card = page.get_by_role("dialog", name="In")
    expect(card).to_contain_text("Fern")
    card.get_by_role("button", name="Garage").click()
    expect(card).to_have_count(0)
    eventually(lambda: thing(server, "Fern")["parent_id"] == thing(server, "Garage")["id"], what="the place")
    page.get_by_role("button", name="Change Cost ($) of Fern").click()
    card = page.get_by_role("dialog", name="Cost ($)")
    card.get_by_label("Cost ($)").fill("42")
    settle(page)
    check_page(page, "blueprint-cell-card-phone", width=True)
    card.get_by_role("button", name="Save").click()
    eventually(lambda: str(thing(server, "Fern")["details"].get("cost")) in ("42", "42.0"), what="the cost")
    # the whole thing opens from its name, or from the card
    page.get_by_role("button", name="Change Status of Fern").click()
    page.get_by_role("dialog", name="Status").get_by_role("button", name="Open Fern").click()
    expect(page.locator("#panel").get_by_label("Name", exact=True)).to_have_value("Fern")
    api(server["base"], "PATCH", f"things/{server['fern']['id']}", {"parent_id": None, "details": {"cost": 20}})
    assert page.errors == []
