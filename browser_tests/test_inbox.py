"""The Inbox: new tasks one at a time, each choice taking it out, Later, the tab's count, the list, and accounts without it."""
import re
import sqlite3

import pytest
from playwright.sync_api import expect

from conftest import APP_DIR, api, check_page, eventually, seed, settle, start_server
from test_actions import add, item_now, today

COVERS = {"Inbox", "TriageCard", "TabBar", "inbox"}
POPS = {"X-Remote-User-Id": "u-pops", "X-Remote-User-Display-Name": "Pops"}
EM = {"X-Remote-User-Id": "u-em", "X-Remote-User-Display-Name": "Em"}


@pytest.fixture(scope="module")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("inbox"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


def arrived(server, *titles) -> list[dict]:
    """Tasks as if they'd come from Asana or Home Assistant: new, oldest first."""
    made = [add(server, t) for t in titles]
    with sqlite3.connect(server["db"]) as db:
        for n, task in enumerate(made):
            db.execute("UPDATE items SET inbox = ? WHERE id = ?", (f"2026-12-20T09:0{n}:00", task["id"]))
    return made


def clear(server) -> None:
    with sqlite3.connect(server["db"]) as db:
        db.execute("UPDATE items SET inbox = NULL, inbox_after = NULL")


def card(page):
    return page.locator("#view article")


def test_one_at_a_time(server, page_at):
    clear(server)
    first, second, third, fourth = arrived(server, "Review the contract", "Order the filters", "Reply to Priya", "Call the council")
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/inbox")
    settle(page)
    tab = page.get_by_role("tablist", name="View tabs").get_by_role("tab", name=re.compile("^Inbox"))
    expect(tab).to_contain_text("4")
    expect(card(page).get_by_role("heading")).to_have_text("Review the contract")
    expect(card(page)).to_contain_text("1 of 4")
    check_page(page, "inbox")
    card(page).get_by_label("Importance").select_option("high")
    eventually(lambda: item_now(server, first["id"])["importance"] == "high", what="the importance to change")
    expect(card(page).get_by_role("heading")).to_have_text("Review the contract")  # still deciding it
    card(page).get_by_role("button", name="Today").click()
    expect(card(page).get_by_role("heading")).to_have_text("Order the filters")
    assert item_now(server, first["id"])["planned_day"] == today(server) and not item_now(server, first["id"])["inbox"]
    card(page).get_by_role("button", name="Later").click()
    expect(card(page).get_by_role("heading")).to_have_text("Reply to Priya")
    assert item_now(server, second["id"])["inbox_after"] > today(server)
    card(page).get_by_role("button", name="Not mine").click()
    expect(card(page).get_by_role("heading")).to_have_text("Call the council")
    with sqlite3.connect(server["db"]) as db:  # archived tasks aren't sent to the screens
        assert db.execute("SELECT status FROM items WHERE id = ?", (third["id"],)).fetchone()[0] == "archived"
    card(page).get_by_role("button", name="Someday").click()
    expect(page.locator("#view")).to_contain_text("Nothing new")
    assert not item_now(server, fourth["id"])["inbox"] and not item_now(server, fourth["id"])["planned_day"]
    expect(tab).not_to_contain_text("4")
    assert page.errors == []


def test_pick_a_day_and_done(server, page_at):
    clear(server)
    first, second = arrived(server, "Book the dentist", "Return the parcel")
    page = page_at("phone")
    page.goto(f"{server['base']}#/v/inbox")
    settle(page)
    check_page(page, "inbox-phone")
    card(page).get_by_role("button", name="Pick a day").click()
    card(page).get_by_label("Pick a day").fill("2027-02-03")
    expect(card(page).get_by_role("heading")).to_have_text("Return the parcel")
    assert item_now(server, first["id"])["planned_day"] == "2027-02-03"
    card(page).get_by_role("button", name="Done").click()
    eventually(lambda: item_now(server, second["id"])["status"] == "done", what="it to be done")


def test_the_list_and_opening_one(server, page_at):
    clear(server)
    [task] = arrived(server, "Look at the quote")
    page = page_at("desktop")
    page.goto(f"{server['base']}#/v/inbox")
    settle(page)
    page.get_by_role("radiogroup", name="Show").get_by_role("radio", name="List").click()
    page.locator(f'#view li[data-id="{task["id"]}"]').click()
    expect(page.locator("#panel")).to_be_visible()
    eventually(lambda: not item_now(server, task["id"])["inbox"], what="opening it to count as seen")


def test_an_assigned_account_has_no_inbox(server, page_at):
    for who in (POPS, EM):
        api(server["base"], "GET", "state", headers=who)
    api(server["base"], "PATCH", "accounts/u-em", {"level": "assigned"}, headers=POPS)
    page = page_at("desktop", headers=EM)
    page.goto(f"{server['base']}#/v/inbox")
    settle(page)
    expect(page.get_by_role("tablist", name="View tabs").get_by_role("tab")).to_have_text(["Calendar", "Blueprint"])
