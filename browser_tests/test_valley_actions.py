"""The valley's two tools: Edit the valley, and Build."""
import re
import time

from playwright.sync_api import expect

from conftest import api, eventually


def open_valley(page, server) -> None:
    # these check what the tools do, not the picture (compare.py does that), and drawing is slow without a graphics card
    page.add_init_script("for (const n of ['drawElements', 'drawArrays']) WebGL2RenderingContext.prototype[n] = () => {};")
    page.goto(f"{server['base']}landfall")
    expect(page.locator("#loading")).to_have_count(0, timeout=30_000)


def test_editor_finds_and_shows_a_model(server, page_at):
    page = page_at("desktop")
    open_valley(page, server)
    page.click("#setBtn")
    page.click("#editBtn")
    expect(page.locator("#editor")).to_be_visible()
    page.click("#edBack")  # it opens on what you looked at last
    page.fill("#edSearch", "station")
    page.locator('#edTree [data-item="station"]').click()
    expect(page.locator("#edInsp h3")).to_have_text("Station")
    expect(page.locator('#edTree [data-item="ship"]')).to_have_count(0)
    page.click("#edDone")
    expect(page.locator("#editor")).to_be_hidden()
    assert page.errors == []


def test_build_place_keep_and_remove(server, page_at):
    api(server["base"], "PUT", "game/doc/layout/valley", {
        "moves": {}, "swaps": {}, "added": [], "savedAt": int(time.time() * 1000),
        "city": {"roads": [], "zones": [], "props": [], "extra": 50, "nid": 1}})
    page = page_at("desktop")
    open_valley(page, server)
    saved = lambda: api(server["base"], "GET", "game/doc/layout/valley")["data"]["city"]["props"]
    left = lambda: int(re.sub(r"\D", "", page.locator("#bbSup").inner_text()))
    page.click("#buildBtn")
    eventually(lambda: left() >= 50, what="the supplies to load")
    start = left()
    page.click('#bbTools [data-tool="deco"]')
    page.click('#bbPal [data-kind="bench"]')
    # the first clear spot: some of the ground is water, road or already built on
    spots = [(x, y) for y in (420, 480, 540, 360) for x in (300, 420, 540, 700, 820)]
    for spot in spots:
        page.mouse.click(*spot)
        if left() < start:
            break
    assert left() == start - 2
    eventually(lambda: [p["kind"] for p in saved()] == ["bench"], what="the bench to be saved")

    open_valley(page, server)
    page.click("#buildBtn")
    eventually(lambda: left() == start - 2, what="the bench to be remembered")
    page.click('#bbTools [data-tool="remove"]')
    page.mouse.click(*spot)
    eventually(lambda: left() == start, what="the supplies to come back")
    eventually(lambda: saved() == [], what="the bench to be gone")
    assert page.errors == []
