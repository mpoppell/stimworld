"""The sheet at the side (from the bottom on a phone): a task, or a place or thing, and what can be changed in it."""
import json
import sqlite3
from datetime import date, timedelta

import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, eventually, open_panel, seed, settle, start_server
from test_actions import add, item_now, today

COVERS = {"Sheets", "TaskSheet", "ThingSheet", "TaskMore", "Files", "FloorMap", "StreamPicker", "ThingFields", "AsanaNote"}  # what this file checks, for affected.py


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("sheets"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def opened(page, server, item):
    page.goto(f"{server['base']}#/today")
    settle(page)
    open_panel(page, item["id"])
    sheet = page.locator("#panel")
    expect(sheet).to_be_visible()
    return sheet


def test_a_task_saves_as_you_edit(server, page_at):
    task = add(server, "Edit me")
    page = page_at("desktop")
    sheet = opened(page, server, task)
    now = lambda: item_now(server, task["id"])

    notes = sheet.get_by_label("Notes")
    notes.click()
    page.keyboard.type("Two words ")
    eventually(lambda: now()["description"].strip() == "Two words", what="the notes to save by themselves")
    page.wait_for_timeout(300)
    page.keyboard.type("more")  # what was typed stays as typed, even though the server trimmed it
    expect(notes).to_have_value("Two words more")
    sheet.get_by_label("Title").fill("Edited")  # leaving the notes saves them at once
    eventually(lambda: now()["description"] == "Two words more", what="the rest of the notes")
    eventually(lambda: now()["title"] == "Edited", what="the title")
    sheet.get_by_label("Title").fill("")
    expect(sheet.get_by_text("Give the task a title")).to_be_visible()
    sheet.get_by_label("Title").fill("Edited again")
    page.keyboard.press("Control+s")
    eventually(lambda: now()["title"] == "Edited again", what="the title, on Ctrl+S")

    sheet.get_by_text("High", exact=True).click()
    eventually(lambda: now()["importance"] == "high", what="the importance")
    sheet.get_by_role("button", name="Tomorrow", exact=True).click()
    tomorrow = str(date.fromisoformat(today(server)) + timedelta(days=1))
    eventually(lambda: now()["planned_day"] == tomorrow, what="the day")
    expect(sheet.get_by_label("Planned for")).to_have_value(tomorrow)
    sheet.get_by_role("button", name="Clear", exact=True).click()
    eventually(lambda: not now()["planned_day"], what="no day")
    sheet.get_by_role("button", name="Waiting", exact=True).click()
    eventually(lambda: now()["waiting"], what="the marker")
    sheet.get_by_text("More details").click()
    sheet.get_by_label("Remind me on my phone at").fill(f"{tomorrow}T09:30")
    eventually(lambda: (now()["remind_at"] or "").startswith(f"{tomorrow}T09:30"), what="the reminder")
    sheet.get_by_role("button", name="Close (Esc)").click()
    expect(sheet).to_be_hidden()
    assert page.errors == []


def test_streams_and_the_main_one(server, page_at):
    task = add(server, "In a stream")
    page = page_at("desktop")
    sheet = opened(page, server, task)
    now = lambda: item_now(server, task["id"])
    first = now()["primary_stream_id"]
    other = next(s for s in api(server["base"], "GET", "state")["streams"] if s["context"] == "work" and not s["archived"])
    chip = sheet.get_by_role("button", name=other["name"], exact=True)
    chip.click()
    eventually(lambda: now()["streams"] == [first, other["id"]] and now()["primary_stream_id"] == first, what="both streams")
    chip.click()
    eventually(lambda: now()["primary_stream_id"] == other["id"], what="it to be the main one")
    chip.click()
    eventually(lambda: now()["streams"] == [first] and now()["primary_stream_id"] == first, what="it to go")
    assert page.errors == []


def test_asana_notes_wait_for_sync(server, page_at):
    task = server["seed"]["asana"]
    page = page_at("desktop")
    sheet = opened(page, server, task)
    sheet.get_by_role("button", name="Add Notes / Next Steps").click()
    box = sheet.get_by_role("textbox", name="Notes / Next Steps")
    expect(box).to_be_focused()
    page.keyboard.type("Ask Priya")
    sync = sheet.get_by_role("button", name="Sync to Asana")
    expect(sync).to_be_enabled()
    asked = []
    page.on("dialog", lambda d: (asked.append(d.message), d.dismiss()))
    sheet.get_by_role("button", name="Close (Esc)").click()  # it asks, and stays when told to
    expect(sheet).to_be_visible()
    assert asked == ["Leave without syncing your changes to Asana?"]
    expect(box).to_have_value("Ask Priya")
    sent = []
    def answer(route):
        sent.append(route.request.post_data_json)
        route.fulfill(json={})
    page.route("**/api/asana/notes", answer)
    sync.click()
    eventually(lambda: sent or page.wait_for_timeout(50), what="the note to be sent")
    assert sent == [{"item": task["id"], "name": "Notes / Next Steps", "text": "Ask Priya"}]
    expect(sync).to_be_disabled()
    sheet.get_by_role("button", name="Add Notes / Next Steps").click()
    page.keyboard.type("Never mind")
    sheet.get_by_role("button", name="Discard").click()
    expect(sync).to_be_disabled()
    sheet.get_by_role("button", name="Close (Esc)").click()
    expect(sheet).to_be_hidden()
    assert len(asked) == 1 and page.errors == []


def test_connections_in_a_task(server, page_at):
    task = add(server, "Has connections")
    api(server["base"], "POST", "links", {"kind": "subtask", "item": add(server, "First part")["id"], "target": task["id"]})
    garage = next(t for t in api(server["base"], "GET", "state")["register"]["things"] if t["name"] == "Garage")
    api(server["base"], "POST", f"items/{task['id']}/where", {"thing_id": garage["id"]})
    page = page_at("desktop")
    sheet = opened(page, server, task)
    expect(sheet).to_contain_text("Subtasks, 0 of 1 done")
    sheet.get_by_label("Add a subtask").fill("Second part")
    page.keyboard.press("Enter")
    expect(sheet).to_contain_text("Subtasks, 0 of 2 done")
    expect(sheet.get_by_label("Add a subtask")).to_have_value("")
    sheet.get_by_role("button", name="Complete Second part").click()
    expect(sheet).to_contain_text("Subtasks, 1 of 2 done")
    sheet.get_by_role("button", name="Remove the connection to Second part").click()
    expect(sheet).to_contain_text("Subtasks, 0 of 1 done")
    sheet.get_by_title("Open Garage").click()
    expect(sheet.get_by_label("Name")).to_have_value("Garage")
    open_panel(page, task["id"])
    sheet.get_by_role("button", name="First part", exact=True).click()
    expect(sheet.get_by_label("Title")).to_have_value("First part")
    expect(sheet).to_contain_text("Subtask of")
    assert page.errors == []


def test_someone_elses_asana_task(server, page_at):
    task = add(server, "Held up", planned_day=today(server))
    theirs = {"gid": "99", "name": "Approve the copy", "assignee": "Priya", "due": None, "completed": False, "link": "https://app.asana.com/0/0/99",
              "status": "In review", "project": "Launch", "notes": [{"name": "Notes", "text": "Nearly there"}]}
    with sqlite3.connect(server["db"]) as con:
        con.execute("UPDATE items SET source = 'asana', source_id = '1200000000000077', extra = ? WHERE id = ?",
                    (json.dumps({"depends_on": [theirs], "notes": []}), task["id"]))
    page = page_at("desktop")
    sheet = opened(page, server, task)
    sheet.get_by_role("button", name="Approve the copy").click()
    expect(sheet).to_contain_text("Nearly there")
    expect(sheet).to_contain_text("Priya's task, read from Asana")
    expect(sheet.get_by_role("link", name="Open Approve the copy in Asana")).to_have_attribute("href", theirs["link"])
    assert page.errors == []


def test_deleting_closes_it(server, page_at):
    task = add(server, "Delete me")
    page = page_at("desktop")
    sheet = opened(page, server, task)
    sheet.get_by_role("button", name="Delete", exact=True).click()
    expect(sheet).to_be_hidden()
    assert not any(i["id"] == task["id"] and i["status"] == "open" for i in api(server["base"], "GET", "state")["items"])
    assert page.errors == []


def test_the_sheet_on_a_phone(server, page_at):
    task = add(server, "Pull me up", planned_day=today(server))
    page = page_at("phone")
    sheet = opened(page, server, task)
    page.wait_for_timeout(400)
    tall = lambda: sheet.bounding_box()["height"] / page.viewport_size["height"]

    def pull(by):
        box = sheet.bounding_box()
        page.mouse.move(60, box["y"] + 20)
        page.mouse.down()
        page.mouse.move(60, box["y"] + 20 + by, steps=5)
        page.mouse.up()
        page.wait_for_timeout(500)

    assert 0.6 < tall() < 0.75
    pull(-120)
    assert tall() > 0.95
    pull(150)
    assert 0.6 < tall() < 0.75
    sheet.get_by_label("Title").click()  # typing needs the room
    page.wait_for_timeout(500)
    assert tall() > 0.95
    sheet.get_by_role("button", name="Change").click()
    expect(sheet).to_contain_text("Work")
    pull(150)
    pull(150)
    expect(sheet).to_be_hidden()
    assert page.errors == []


def test_a_thing(server, page_at):
    base = server["base"]
    drill = server["seed"]["drill"]
    now = lambda: next((t for t in api(base, "GET", "state")["register"]["things"] if t["id"] == drill["id"]), None)
    page = page_at("desktop")
    page.goto(f"{base}#/blueprint")
    settle(page)
    page.evaluate(f"openThingPanel({drill['id']})")
    sheet = page.locator("#panel")
    sheet.get_by_label("Name").fill("Cordless drill")
    page.keyboard.press("Enter")
    eventually(lambda: now()["name"] == "Cordless drill", what="the name")
    sheet.get_by_label("Status").select_option("lent")
    eventually(lambda: now()["status"] == "lent", what="the status")
    sheet.get_by_label("Add a task for Cordless drill").fill("Charge it")
    page.keyboard.press("Enter")
    expect(sheet.locator("[data-tasks]")).to_contain_text("Charge it")
    sheet.get_by_label("Supplier", exact=True).fill("Bunnings")
    sheet.get_by_label("Cost ($)", exact=True).fill("199")
    sheet.get_by_label("Cost ($)", exact=True).blur()
    eventually(lambda: now()["details"].get("supplier") == "Bunnings" and str(now()["details"].get("cost")) in ("199", "199.0"), what="the details")
    sheet.get_by_role("button", name="Pin Supplier to the top").click(force=True)
    expect(sheet.get_by_role("button", name="Unpin Supplier")).to_have_count(1)
    sheet.get_by_role("button", name="Hide Serial number on this device").click(force=True)
    expect(sheet.get_by_label("Serial number", exact=True)).to_have_count(0)
    sheet.get_by_role("button", name="Serial number").click()
    expect(sheet.get_by_label("Serial number", exact=True)).to_have_count(1)
    sheet.get_by_role("button", name="Unpin Supplier").click(force=True)

    # connect it to a person who isn't here yet
    sheet.get_by_role("button", name="Connect", exact=True).first.click()
    dlg = page.locator("dialog[open]")
    dlg.get_by_role("button", name="Lent to").click()
    dlg.get_by_role("searchbox").fill("Sam")
    dlg.get_by_role("button", name="Add “Sam” as a new person").click()
    expect(dlg).to_have_count(0)
    expect(sheet.get_by_role("button", name="Remove the connection to Sam")).to_be_visible()

    # and give it a task that's there already
    task = add(server, "Buy drill bits")
    eventually(lambda: page.evaluate(f"S.items.some(i => i.id === {task['id']})"), what="the page to know the task")
    sheet.get_by_role("button", name="Connect", exact=True).first.click()
    dlg.get_by_role("searchbox").fill("drill bits")
    page.keyboard.press("Enter")
    expect(sheet.locator("[data-tasks]")).to_contain_text("Buy drill bits")

    page.once("dialog", lambda d: d.accept())
    sheet.get_by_role("button", name="Delete", exact=True).click()
    expect(sheet).to_be_hidden()
    assert now() is None and page.errors == []


def test_adding_a_thing(server, page_at):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/blueprint")
    settle(page)
    page.get_by_role("button", name="Add", exact=True).click()
    dlg = page.locator("dialog[open]")
    dlg.get_by_label("Name").fill("Fern")
    dlg.get_by_label("Kind").select_option("plant")
    dlg.get_by_label("Botanical name").fill("Asplenium")
    dlg.get_by_label("Inside").select_option(label=next(o for o in dlg.get_by_label("Inside").locator("option").all_inner_texts() if "Garage" in o))
    dlg.get_by_role("button", name="Add", exact=True).click()
    expect(dlg).to_have_count(0)
    expect(page.locator("#panel").get_by_label("Name", exact=True)).to_have_value("Fern")
    fern = next(t for t in api(server["base"], "GET", "state")["register"]["things"] if t["name"] == "Fern")
    assert fern["kind"] == "plant" and fern["details"]["botanical_name"] == "Asplenium" and fern["parent_id"]
    assert page.errors == []


def test_the_floor_map_opens_a_linked_place(server, page_at):
    room = api(server["base"], "POST", "things", {"kind": "room", "name": "Laundry", "details": {"map_room": "laundry"}})["thing"]
    page = page_at("desktop", {"sw-bp-mode": "map"})
    # the Floor Map app is installed: its page is in /local/floor_map/ (dev mode has none)
    page.route("**/local/floor_map/**", lambda r: r.fulfill(status=200, content_type="text/html", body="<!doctype html><title>Floor map</title>"))
    page.goto(f"{server['base']}#/blueprint")
    settle(page)
    expect(page.locator("iframe[title='Floor map']")).to_be_visible()
    page.evaluate("postMessage({ type: 'floor-map:room', room: 'laundry', name: 'Laundry' }, location.origin)")
    expect(page.locator("#panel").get_by_label("Name", exact=True)).to_have_value("Laundry")
    page.evaluate("postMessage({ type: 'floor-map:room', room: 'attic', name: 'Attic' }, location.origin)")
    expect(page.get_by_text("No place is linked to Attic yet")).to_be_visible()
    api(server["base"], "DELETE", f"things/{room['id']}")
