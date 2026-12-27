"""The Table tab of tasks: columns, editing in cells, grouping, dragging to another group, and a phone."""
import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, check_page, eventually, seed, settle, start_server

COVERS = {"Streams", "TabBar", "TaskTable", "TaskCell", "TaskCellCard", "ColumnMenu", "TableFields", "ColumnHead", "drop"}  # what this file checks, for affected.py


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("task-table"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    base = server["base"]
    for name in ("Tiling", "Garden beds"):
        api(base, "POST", "streams", {"name": name, "context": "home"})
    streams = api(base, "GET", "state")["streams"]
    server["a"], server["b"] = [next(s for s in streams if s["name"] == name) for name in ("Tiling", "Garden beds")]
    a, b = server["a"]["id"], server["b"]["id"]
    server["tile"] = api(base, "POST", "items", {"title": "Order the tiles", "context": "home", "streams": [a], "primary_stream": a})["item"]
    api(base, "POST", "items", {"title": "Prune the roses", "context": "home", "streams": [b], "primary_stream": b})
    yield server
    proc.terminate()
    proc.wait(10)


def item(server, ident):
    return next(i for i in api(server["base"], "GET", "state")["items"] if i["id"] == ident)


def as_table(page_at, server, width="desktop"):
    page = page_at(width)
    page.goto(f"{server['base']}#/v/table")
    settle(page)
    expect(page.get_by_role("table", name="Tasks")).to_be_visible()
    return page


def test_the_table_tab_shows_every_task(server, page_at):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/board")
    settle(page)
    page.get_by_role("tablist", name="View tabs").get_by_role("tab", name="Table").click()
    table = page.get_by_role("table", name="Tasks")
    expect(table.locator("thead th").nth(1)).to_have_text("Task")  # after the tick-box column
    heads = [h.inner_text().strip() for h in table.locator("thead th").all()][1:]
    assert heads[:7] == ["Task", "Stream", "Planned", "Due", "Importance", "Estimate", "From"], heads
    expect(table).to_contain_text("Order the tiles")
    expect(table).to_contain_text("Fix checkout bug")
    expect(table.get_by_role("rowheader", name="Paint the fence")).to_be_visible()
    check_page(page, "task-table", width=True)
    assert page.errors == []


def test_cells_change_in_place_and_a_title_opens_the_task(server, page_at):
    page = as_table(page_at, server)
    tile = server["tile"]["id"]
    page.get_by_label("Importance of Order the tiles").select_option("high")
    eventually(lambda: item(server, tile)["importance"] == "high", what="the importance")
    page.get_by_label("Planned of Order the tiles").fill("2027-01-04")
    page.get_by_label("Planned of Order the tiles").press("Enter")
    eventually(lambda: item(server, tile)["planned_day"] == "2027-01-04", what="the plan")
    page.get_by_label("Estimate of Order the tiles").fill("45")
    page.get_by_label("Estimate of Order the tiles").press("Enter")
    eventually(lambda: item(server, tile)["estimate"] == 45, what="the estimate")
    page.get_by_role("rowheader", name="Fix checkout bug").get_by_role("button").click()  # a title opens the task, where Sync to Asana is
    expect(page.locator("#panel")).to_contain_text("Sync to Asana")
    assert page.errors == []


def test_dragging_to_another_group_moves_it(server, page_at):
    page = as_table(page_at, server)
    a, b, tile = server["a"], server["b"], server["tile"]["id"]
    title = page.get_by_role("rowheader", name="Order the tiles")
    target = page.locator("tbody").filter(has=page.locator("th[scope=rowgroup]", has_text=b["name"])).first
    landing = target.get_by_role("rowheader", name="Prune the roses")
    landing.scroll_into_view_if_needed()  # it's at the foot of the table's own scrolling box
    title.drag_to(landing)
    expect(page.get_by_text(f"Moved Order the tiles to {b['name']}")).to_be_visible()  # lets the browser finish the drop
    eventually(lambda: item(server, tile)["primary_stream_id"] == b["id"], what="the move")
    assert b["id"] in item(server, tile)["streams"] and a["id"] not in item(server, tile)["streams"]
    api(server["base"], "PATCH", f"items/{tile}", {"streams": [a["id"]], "primary_stream": a["id"]})
    assert page.errors == []


def test_sort_group_and_fields(server, page_at):
    page = as_table(page_at, server)
    page.get_by_role("combobox", name="Group by").select_option("col:importance")
    expect(page.locator("th[scope=rowgroup]").first).to_be_visible()
    page.get_by_role("button", name="Fields").click()
    dlg = page.get_by_role("dialog", name="Fields")
    expect(dlg.get_by_text("Priority score")).to_be_visible()
    expect(dlg.get_by_role("button", name="Add field")).to_have_count(0)  # tasks have no fields of your own yet
    dlg.get_by_text("Home/Work").click()
    page.keyboard.press("Escape")
    expect(page.get_by_role("table", name="Tasks").locator("thead")).to_contain_text("Home/Work")
    assert page.errors == []


def test_the_table_on_a_phone(server, page_at):
    page = as_table(page_at, server, "phone")
    expect(page.get_by_role("toolbar", name="Table tools").get_by_role("combobox", name="Group by")).to_be_visible()
    assert page.locator("tbody select, tbody input:not([type=checkbox])").count() == 0  # only the boxes that pick rows
    page.get_by_role("button", name="Change Importance of Order the tiles").click()
    card = page.get_by_role("dialog", name="Importance")
    settle(page)
    check_page(page, "task-table-card", width=True)
    card.get_by_role("button", name="Low").click()
    eventually(lambda: item(server, server["tile"]["id"])["importance"] == "low", what="the importance")
    page.get_by_role("button", name="Change Stream of Order the tiles").click()
    page.get_by_role("dialog", name="Move to a stream").get_by_role("button", name=server["b"]["name"]).click()
    eventually(lambda: item(server, server["tile"]["id"])["primary_stream_id"] == server["b"]["id"], what="the move")
    api(server["base"], "PATCH", f"items/{server['tile']['id']}", {"streams": [server["a"]["id"]], "primary_stream": server["a"]["id"]})
    assert page.errors == []


def test_a_saved_table_tab_shows_on_another_device(server, page_at):
    base = server["base"]
    page = as_table(page_at, server)
    page.get_by_role("combobox", name="Group by").select_option("col:planned")
    page.get_by_role("button", name="Save", exact=True).click()
    eventually(lambda: next(v for v in api(base, "GET", "state")["views"] if v["id"] == "table")["setup"]["table"]["group"] == "col:planned",
               what="the Table tab to be saved")
    other = page_at("phone")
    other.goto(f"{base}#/v/table")
    settle(other)
    expect(other.get_by_role("combobox", name="Group by")).to_have_value("col:planned")
    check_page(other, "task-views-phone", width=True)
    api(base, "DELETE", "views/table")
    assert page.errors == [] and other.errors == []
