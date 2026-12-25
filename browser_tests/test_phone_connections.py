"""Connect, the connections outline and To get lists on a phone: full screen, big rows, one level at a time."""
from playwright.sync_api import expect

from conftest import api, check_page, eventually, open_panel, settle

COVERS = {"Connect", "Outline", "OutlineRow", "ToGet", "PickList", "Dialog", "ConnectionRow"}  # what this file checks, for affected.py


def made(server):
    base = server["base"]
    trip = api(base, "POST", "items", {"title": "Trip to the hardware shop", "context": "home"})["item"]
    shed = api(base, "POST", "things", {"kind": "room", "name": "Garden shed"})["thing"]
    hose = api(base, "POST", "things", {"name": "Garden hose", "parent_id": shed["id"], "status": "wishlist"})["thing"]
    rake = api(base, "POST", "things", {"name": "Garden rake", "parent_id": shed["id"]})["thing"]
    for b in (hose, rake):
        api(base, "POST", "connections", {"kind": "get", "a": {"kind": "task", "id": trip["id"]}, "b": {"kind": "thing", "id": b["id"]}})
    api(base, "POST", "connections", {"kind": "connected", "a": {"kind": "task", "id": trip["id"]}, "b": {"kind": "thing", "id": shed["id"]}})
    return trip, hose


def box(locator):
    b = locator.bounding_box()
    assert b, "not on screen"
    return b


def test_connect_takes_the_whole_phone_screen(server, page_at):
    trip, hose = made(server)
    page = page_at("phone")
    page.goto(f"{server['base']}#/today")
    settle(page)
    open_panel(page, trip["id"])
    page.locator("#panel").get_by_role("button", name="Connect", exact=True).first.click()
    dlg = page.locator("dialog[open]")
    dlg.get_by_label("Search tasks, things and meetings").fill("Garden")
    rows = dlg.get_by_role("button", name="Garden rake")
    expect(rows.first).to_be_visible()
    settle(page)
    whole = box(dlg)
    assert whole["width"] >= 385 and whole["height"] >= 800, whole
    assert box(rows.first)["height"] >= 56
    check_page(page, "phone-connect", width=True)


def test_the_outline_goes_one_level_at_a_time_with_a_way_back(server, page_at):
    trip, hose = made(server)
    page = page_at("phone")
    page.goto(f"{server['base']}#/today")
    settle(page)
    open_panel(page, trip["id"])
    page.locator("#panel").get_by_role("button", name="Show all").click()
    dlg = page.locator("dialog[open]")
    shed = dlg.get_by_role("button", name="Garden shed", exact=False).first
    expect(shed).to_be_visible()
    assert box(shed)["height"] >= 56
    dlg.get_by_role("button", name="Show what's connected to Garden shed").click()
    expect(dlg.get_by_role("button", name="Back to Trip to the hardware shop")).to_be_visible()
    expect(dlg.get_by_role("heading", name="Garden shed")).to_be_visible()
    expect(dlg).not_to_contain_text("To get (2)")  # the level above is out of the way
    settle(page)
    check_page(page, "phone-outline-level", width=True)
    dlg.get_by_role("button", name="Back to Trip to the hardware shop").click()
    expect(dlg).to_contain_text("To get (2)")


def test_to_get_has_big_ticks(server, page_at):
    trip, hose = made(server)
    page = page_at("phone")
    page.goto(f"{server['base']}#/today")
    settle(page)
    open_panel(page, trip["id"])
    tick = page.locator("#panel").get_by_role("checkbox", name="Got Garden hose")
    expect(tick).to_be_visible()
    target = box(tick.locator("xpath=.."))
    assert target["height"] >= 44 and target["width"] >= 44, target
    tick.check()
    eventually(lambda: next(t for t in api(server["base"], "GET", "state")["register"]["things"] if t["id"] == hose["id"])["status"] == "owned",
               what="the hose to be owned")
    settle(page)
    head = page.locator("#panel").get_by_role("button", name="Connect", exact=True).first
    assert box(head)["x"] + box(head)["width"] <= 390, "Connect runs off the screen"
    check_page(page, "phone-to-get", width=True)
