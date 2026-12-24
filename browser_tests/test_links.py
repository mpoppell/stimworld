import json
import sqlite3

import pytest
from playwright.sync_api import expect

from conftest import api, open_panel, settle

COVERS = {"TaskSheet", "TaskList", "Schedule", "Event", "ThingCard", "ThingSheet", "ThingFields"}  # what this file checks, for affected.py


@pytest.fixture
def bad_thing(server):
    """A link saved before 0.30.0 checked them: straight into the database, past safe_link."""
    t = api(server["base"], "POST", "things", {"name": "Old manual"})["thing"]
    with sqlite3.connect(server["db"]) as con:
        con.execute("UPDATE things SET details = ? WHERE id = ?",
                    (json.dumps({"link": "javascript:alert(1)", "brand": " JaVaScRiPt:alert(2)"}), t["id"]))
    return t


def test_stored_bad_link_is_not_clickable(server, page_at, bad_thing):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/blueprint")
    settle(page)
    page.evaluate(f"revealThing({bad_thing['id']})")
    expect(page.get_by_text("javascript:alert(1)", exact=True).first).to_be_visible()
    hrefs = page.evaluate("[...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'))")
    assert not [h for h in hrefs if h.strip().lower().startswith(("javascript:", "data:", "vbscript:"))]
    assert "javascript:alert(1)" in page.evaluate("document.body.innerText")


def test_own_paths_still_link(server, page_at):
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    fence = server["seed"]["fence"]
    open_panel(page, fence['id'])
    expect(page.locator("#panel a[href='https://example.com/paint']").first).to_be_attached()
    hrefs = page.evaluate("[...document.querySelectorAll('#panel a[href]')].map(a => a.getAttribute('href'))")
    assert "https://example.com/paint" in hrefs
    assert page.evaluate("safeHref('/todo?entity_id=todo.shopping_list')") == "/todo?entity_id=todo.shopping_list"
    assert page.evaluate("safeHref('#/today')") == "#/today"
    for bad in ("//evil.example", " javascript:x", "java\tscript:x", "data:text/html,x"):
        assert page.evaluate(f"safeHref({json.dumps(bad)})") is None, bad
    for ok in ("mailto:a@b.au", "tel:131313", "HTTPS://x.au"):
        assert page.evaluate(f"safeHref({json.dumps(ok)})") == ok


def test_meeting_and_list_links_are_drawn(server, page_at):
    """Links the app builds itself: a meeting's Join and calendar links, a Home Assistant list,
    and an app's own page (Wellbeing) opened from a to-do item."""
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    expect(page.get_by_text("Stand-up with Priya", exact=True)).to_be_visible()
    hrefs = page.evaluate("[...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href'))")
    assert "https://meet.google.com/abc-defg-hij" in hrefs
    assert "/hassio/ingress/wellbeing_panel" in hrefs
    assert "/todo?entity_id=todo.shopping_list" in hrefs
