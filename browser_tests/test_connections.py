"""Connections on screen: Connect, To get lists, the outline and meetings."""
import pytest
from playwright.sync_api import expect

from conftest import api, check_page, eventually, open_panel, settle

COVERS = {"Connect", "ToGet", "Outline", "Meeting", "Event", "TaskConnections", "ThingConnect", "ThingConnections", "Ends"}  # what this file checks, for affected.py


def task_named(server, title):
    return next((i for i in api(server["base"], "GET", "state")["items"] if i["title"] == title), None)


def thing_named(server, name):
    return next((t for t in api(server["base"], "GET", "state")["register"]["things"] if t["name"] == name), None)


def open_task(page, server, title):
    page.goto(f"{server['base']}#/today")
    settle(page)
    open_panel(page, task_named(server, title)['id'])
    expect(page.locator("#panel input[maxlength='300']").first).to_have_value(title)


def test_trip_flow(server, page_at):
    api(server["base"], "POST", "items", {"title": "Trip to Bunnings", "context": "home"})
    page = page_at("phone")
    open_task(page, server, "Trip to Bunnings")
    page.locator("#panel").get_by_role("button", name="Connect").first.click()
    dlg = page.locator("dialog[open]")
    dlg.get_by_role("button", name="To get", exact=True).click()
    dlg.get_by_label("Search tasks, things and meetings").fill("Primer")
    dlg.get_by_role("button", name="New thing “Primer” (wish list)").click()
    got = page.locator("#panel").get_by_role("checkbox", name="Got Primer")
    expect(got).to_be_visible()
    got.check()
    eventually(lambda: (thing_named(server, "Primer") or {}).get("status") == "owned", what="Primer to be Owned")
    expect(page.locator("#panel")).to_contain_text("All got. Complete the trip?")
    page.locator("#panel").get_by_role("button", name="Complete the trip").click()
    eventually(lambda: task_named(server, "Trip to Bunnings") is None
               or task_named(server, "Trip to Bunnings")["status"] == "done", what="the trip to be done")
    check_page(page, "trip-done", width=True)


def test_connect_from_a_thing_creates_the_trip(server, page_at):
    primer = api(server["base"], "POST", "things", {"name": "Wood primer", "status": "wishlist"})["thing"]
    page = page_at("desktop")
    page.goto(f"{server['base']}#/blueprint")
    settle(page)
    page.evaluate(f"openConnectEnd({{kind: 'thing', id: {primer['id']}, title: 'Wood primer'}})")
    dlg = page.locator("dialog[open]")
    dlg.get_by_role("button", name="Get on", exact=True).click()
    dlg.get_by_label("Search tasks, things and meetings").fill("Trip to Mitre 10")
    dlg.get_by_role("button", name="New task “Trip to Mitre 10”").click()
    trip = eventually(lambda: task_named(server, "Trip to Mitre 10"), what="the new trip")
    assert [e["other"]["title"] for e in trip["to_get"]] == ["Wood primer"]


def _clear_skin(server):
    base = server["base"]
    clear = api(base, "POST", "items", {"title": "Clear skin", "context": "home"})["item"]
    derm = api(base, "POST", "meetings", {"title": "Dermatologist appointment"})["meeting"]
    api(base, "POST", "connections", {"kind": "dependency", "a": {"kind": "task", "id": clear["id"]},
                                      "b": {"kind": "meeting", "id": derm["id"]}})
    api(base, "POST", "connections", {"a": {"kind": "meeting", "id": derm["id"]}, "b": {"new": "thing", "title": "Doxycycline"}})
    return clear, derm


def test_outline_opens_a_level_at_a_time(server, page_at):
    """On a desktop each level opens underneath; on a phone it steps in instead (test_phone_connections.py)."""
    clear, _ = _clear_skin(server)
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    page.evaluate(f"openOutline('task', {clear['id']})")
    dlg = page.locator("dialog[open]")
    expect(dlg).to_contain_text("Waiting on (1)")
    expect(dlg).to_contain_text("Not booked yet")
    expect(dlg.get_by_text("Doxycycline")).to_have_count(0)
    dlg.get_by_role("button", name="Open Dermatologist appointment").click()
    expect(dlg.get_by_text("Doxycycline")).to_be_visible()
    check_page(page, "outline")


def test_every_one_on_a_recurring_meeting(server, page_at):
    api(server["base"], "POST", "items", {"title": "Bring the sprint notes", "context": "work"})
    page = page_at("desktop")
    page.goto(f"{server['base']}#/week")
    settle(page)
    events = page.evaluate("S.agenda.events.filter(e => e.title === 'Team stand-up').map(e => e.id)")
    assert len(events) == 2
    page.evaluate(f"openEventMeeting(S.agenda.events.find(e => e.id === {events[0]!r}))")
    dlg = page.locator("dialog[open]")
    dlg.get_by_role("button", name="Connect to every one").click()
    dlg.get_by_label("Search tasks, things and meetings").fill("sprint notes")
    dlg.get_by_label("Tasks, things and meetings", exact=True).get_by_role("button", name="Bring the sprint notes").click()
    page.evaluate(f"openEventMeeting(S.agenda.events.find(e => e.id === {events[1]!r}))")
    expect(dlg).to_contain_text("Bring the sprint notes")
    expect(dlg).to_contain_text("Every one")


@pytest.mark.parametrize("width", ["phone", "desktop"])
def test_outline_and_connect_are_clean(server, page_at, width):
    clear, derm = _clear_skin(server)
    page = page_at(width)
    page.goto(f"{server['base']}#/today")
    settle(page)
    page.evaluate(f"openConnectEnd({{kind: 'task', id: {clear['id']}, title: 'Clear skin'}})")
    page.locator("dialog[open]").get_by_label("Search tasks, things and meetings").fill("Dox")
    expect(page.locator("dialog[open]").get_by_label("Tasks, things and meetings", exact=True)).to_contain_text("Doxycycline")
    check_page(page, "connect")
    page.evaluate(f"openMeeting({derm['id']})")
    expect(page.locator("dialog[open]")).to_contain_text("Not booked yet")
    check_page(page, "meeting")
