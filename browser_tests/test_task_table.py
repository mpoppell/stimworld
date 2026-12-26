"""The table of tasks on the Streams page: columns, editing in cells, grouping, dragging to another group, and a phone."""
import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, check_page, eventually, seed, settle, start_server

COVERS = {"Streams", "TaskTable", "TaskCell", "TaskCellCard", "ColumnMenu", "TableFields", "ColumnHead", "drop"}  # what this file checks, for affected.py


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
    page = page_at(width, {"sw-streams-as": "table"})
    page.goto(f"{server['base']}#/streams")
    settle(page)
    expect(page.get_by_role("table", name="Tasks")).to_be_visible()
    return page


def test_the_streams_page_switches_to_a_table(server, page_at):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/streams")
    settle(page)
    page.get_by_role("radiogroup", name="Show as").get_by_role("radio", name="Table").click()
    table = page.get_by_role("table", name="Tasks")
    heads = [h.inner_text().strip() for h in table.locator("thead th").all()]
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
    tools = page.get_by_role("toolbar", name="Table tools")
    ys = {round(b["y"] + b["height"] / 2) for b in (tools.get_by_role("radiogroup", name="Show as").bounding_box(),
                                                     tools.get_by_role("combobox", name="Group by").bounding_box())}
    assert len(ys) == 1, "one row of tools"
    assert page.locator("tbody select, tbody input").count() == 0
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


def test_saved_views_of_tasks(server, page_at):
    base = server["base"]
    views = lambda: api(base, "GET", "state")["task_views"]
    page = as_table(page_at, server)
    page.get_by_role("combobox", name="Group by").select_option("col:planned")
    page.get_by_role("button", name="Views", exact=True).click()
    menu = page.get_by_role("dialog", name="Saved views")
    expect(menu).to_contain_text("list or table")
    menu.get_by_label("New view name").fill("By plan")
    page.keyboard.press("Enter")
    chip = page.get_by_title("Saved views")
    expect(chip).to_have_text("By plan")
    assert views()[0]["setup"]["as"] == "table" and views()[0]["setup"]["table"]["group"] == "col:planned"

    page.get_by_role("combobox", name="Group by").select_option("none")
    expect(chip).to_have_text("By plan •")
    chip.click()
    menu.get_by_role("button", name="Leave this view").click()

    # another device, in List: using the view brings the table back as it was saved
    other = page_at("phone", {"sw-streams-as": "list"})
    other.goto(f"{base}#/streams")
    settle(other)
    other.get_by_title("Saved views").click()
    other.get_by_role("dialog", name="Saved views").get_by_text("By plan", exact=True).click()
    expect(other.get_by_role("table", name="Tasks")).to_be_visible()
    expect(other.get_by_role("combobox", name="Group by")).to_have_value("col:planned")
    tools = other.get_by_role("toolbar", name="Table tools")
    expect(tools.get_by_title("Saved views")).to_have_text("By plan")  # in the one row of tools on a phone
    settle(other)
    check_page(other, "task-views-phone", width=True)
    assert page.errors == [] and other.errors == []
