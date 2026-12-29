"""The valley's two tools: Edit the valley, and Build."""
import re
import time

from playwright.sync_api import expect

from conftest import api, eventually
from valley import Valley

COVERS = {"valley/", "browser_tests/valley.py"}  # what this file checks, for affected.py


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


def test_build_a_road_zone_it_and_undo(server, page_at):
    v = Valley(page_at("desktop"), server["base"])
    page = v.open()
    city = lambda: v.layout["city"]
    page.click("#buildBtn")
    page.click('#bbTools [data-tool="road"]')
    page.click('#bbPal [data-mode="straight"]')
    expect(page.locator("#bbHint")).to_contain_text("Click where the road starts")
    for start, end in [((500, 420), (570, 395)), ((600, 350), (670, 325)), ((700, 420), (770, 395))]:  # the first clear stretch
        page.mouse.click(*start)
        expect(page.locator("#bbHint")).to_contain_text("Click to end this stretch")
        page.mouse.move(*end)
        expect(page.locator("#bbHint")).not_to_contain_text("Click to end")
        page.mouse.click(*end)
        page.wait_for_timeout(900)
        if city()["roads"]:
            break
        page.mouse.click(*end, button="right")
    assert len(city()["roads"]) == 1 and "c" not in city()["roads"][0]
    page.mouse.move(end[0] + 90, end[1] + 10)
    page.locator("canvas").first.press("Escape")  # stops drawing, and puts the tool down
    page.click('#bbTools [data-tool="zone"]')
    before = v.supplies
    page.mouse.click(*start)
    page.wait_for_timeout(900)
    assert city()["zones"], page.locator("#toast").inner_text()
    plots = [p for z in city()["zones"] for p in z["plots"]]
    assert v.supplies == before - 4 * len(plots)

    page.click('#bbTools [data-tool="zone"]')  # no tool: click what you've built to pick it
    page.mouse.click(*start)
    expect(page.locator("[data-part=picked]")).to_have_text("Road")
    kept = {**city()}
    page.click("#bbRemove")
    expect(page.locator("#toast")).to_contain_text("Removed road")
    v.until(lambda: city()["roads"] == [] and city()["zones"] == [], what="the road and its plots to go")
    page.locator("#toast").get_by_role("button", name="Undo").click()
    v.until(lambda: city()["roads"] == kept["roads"] and city()["zones"] == kept["zones"], what="them to come back")
    page.click("#bbDone")
    expect(page.locator("#buildBtn")).to_be_focused()
    assert page.errors == []


def test_turn_and_place_two_things_quickly(server, page_at):
    v = Valley(page_at("desktop"), server["base"])
    page = v.open()
    page.click("#buildBtn")
    page.click('#bbTools [data-tool="deco"]')
    page.click('#bbPal [data-kind="bush"]')
    page.click("#bbTurn")
    page.locator("canvas").first.press("r")
    page.evaluate("""() => { const c = document.querySelector('canvas');
        for (let x = 200; x < 1100; x += 60) for (const y of [430, 520, 610]) for (const type of ['pointerdown', 'pointerup'])
          c.dispatchEvent(Object.assign(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 1, bubbles: true }))); }""")
    props = lambda: v.layout["city"]["props"]
    v.until(lambda: len(props()) >= 2, what="more than one bush")
    assert {p["a"] for p in props()} == {0.785} and len({p["id"] for p in props()}) == len(props())
    page.wait_for_timeout(800)
    assert v.supplies == 200 - len(props())
    page.errors[:] = [e for e in page.errors if "setPointerCapture" not in e]  # these taps are made up
    assert page.errors == []


def test_the_camera_answers_keys_and_buttons(server, page_at):
    """Which building is in the middle changes as you turn, zoom and come home."""
    v = Valley(page_at("desktop"), server["base"])
    page = v.open()
    canvas = page.locator("canvas").first
    clinic = lambda: page.evaluate("(() => { const s = document.querySelector('[data-notices=clinic]').style; return [parseFloat(s.left), parseFloat(s.top)]; })()")
    moves = lambda what, act: (lambda was: (act(), v.until(lambda: abs(clinic()[0] - was[0]) + abs(clinic()[1] - was[1]) > 8, what=what)))(clinic())
    page.wait_for_timeout(1500)
    home = clinic()
    moves("the left arrow to turn", lambda: canvas.press("ArrowLeft"))
    moves("the up arrow to tilt", lambda: canvas.press("ArrowUp"))
    moves("plus to zoom", lambda: canvas.press("+"))
    moves("the zoom out button", lambda: page.click("#zout"))
    moves("the turn button", lambda: page.click("#spin"))
    page.click("#home")
    v.until(lambda: abs(clinic()[0] - home[0]) + abs(clinic()[1] - home[1]) < 4, what="the first view to come back")
    page.mouse.move(400, 300)
    moves("the wheel", lambda: page.mouse.wheel(0, -200))
    assert page.errors == []
