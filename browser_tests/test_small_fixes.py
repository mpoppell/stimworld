"""Small faults found after connections (0.31.0)."""
import json
import sqlite3

from playwright.sync_api import expect

from conftest import api, open_panel, settle

COVERS = {"TaskConnections", "TaskSheet", "FloorMap"}  # what this file checks, for affected.py


def test_a_tasks_place_shows_once(server, page_at):
    shed = api(server["base"], "POST", "things", {"kind": "room", "name": "Potting shed"})["thing"]
    job = api(server["base"], "POST", "items", {"title": "Repot the fern", "context": "home"})["item"]
    api(server["base"], "POST", f"items/{job['id']}/where", {"thing_id": shed["id"]})
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    open_panel(page, job["id"])
    expect(page.locator("#panel").get_by_text("Potting shed", exact=True).first).to_be_visible()
    page.wait_for_timeout(800)  # the other connections arrive a moment later
    assert page.locator("#panel").get_by_text("Potting shed", exact=True).count() == 1


def test_an_unsafe_old_link_gets_no_button(server, page_at):
    job = api(server["base"], "POST", "items", {"title": "Old bookmark", "context": "home"})["item"]
    with sqlite3.connect(server["db"]) as con:  # saved before 0.30.0 checked links
        con.execute("UPDATE items SET link = ? WHERE id = ?", ("javascript:alert(1)", job["id"]))
    page = page_at("desktop")
    page.goto(f"{server['base']}#/today")
    settle(page)
    open_panel(page, job["id"])
    expect(page.locator("#panel input[maxlength='300']").first).to_have_value("Old bookmark")
    assert page.locator("#panel").get_by_label("Open link").count() == 0


def test_the_map_says_when_the_floor_map_isnt_installed(server, page_at):
    page = page_at("desktop", {"sw-bp-mode": "map"})
    page.goto(f"{server['base']}#/blueprint")
    settle(page)
    expect(page.get_by_text("Install the Floor Map app to see your house here.")).to_be_visible()
    assert page.locator("iframe[title='Floor map']").count() == 0
