"""Edit the valley: finding things, notes and pictures for Claude, moving, swapping and adding buildings."""
import base64
import json
import re

import pytest
from playwright.sync_api import expect

from valley import LAYOUT, Valley

COVERS = {"valley/", "browser_tests/valley.py"}  # what this file checks, for affected.py

DOT = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==")


@pytest.fixture
def valley(server, page_at):
    made = []

    def make(width: str = "desktop", storage: dict | None = None, **options) -> Valley:
        made.append(Valley(page_at(width, storage), server["base"], **options))
        return made[-1]

    yield make
    assert [v.page.errors for v in made] == [[]] * len(made)


def pick(page, item: str) -> None:
    """Opens one thing from the list of models."""
    if page.locator("#edBack").count():
        page.click("#edBack")
    page.fill("#edSearch", "")
    page.fill("#edSearch", {"home:cabin": "cabin", "clinic": "wellbeing", "add:4": "added"}.get(item, item))
    page.locator(f'#edTree [data-item="{item}"]').click()


def test_the_list_of_models(valley):
    page = valley().open("#edit/clinic")  # an address can open the editor on one thing
    insp = page.locator("#edInsp")
    expect(insp.locator("h3")).to_have_text("Wellbeing clinic")
    page.click("#edBack")
    types = page.locator("#edTree [data-type]")
    expect(types).to_have_count(8)
    expect(types.first).to_contain_text("Sky and land")
    page.locator('#edTree [data-exp="nature"]').click()
    expect(page.locator('#edTree [data-item="dee"]')).to_be_visible()
    page.locator('#edTree [data-exp="nature"]').click()
    expect(page.locator('#edTree [data-item="dee"]')).to_have_count(0)
    page.locator('#edTree [data-type="homes"]').click()
    expect(insp.locator("[data-part=kind]")).to_have_text("All 7, together")
    page.click("#edBack")
    page.locator('#edTree [data-exp="abandoned"]').click()
    page.locator('#edTree [data-group^="abandoned|"]').first.click()
    expect(insp.locator("[data-part=kind]")).to_contain_text("Abandoned buildings: all")
    assert "#edit/type:abandoned|" in page.evaluate("decodeURIComponent(location.hash)")

    page.get_by_role("button", name="See it on its own").click()
    expect(page.locator('#edBar [data-mode="alone"]')).to_have_attribute("aria-pressed", "true")
    page.click("#edSpin")
    expect(page.locator("#edSpin")).to_have_attribute("aria-pressed", "true")
    page.locator("#edHour").fill("22")
    expect(page.locator("#edHourOut")).to_have_text("10:00pm, night")
    page.locator("canvas").first.press("Escape")  # first back to the valley, then out
    expect(page.locator('#edBar [data-mode="valley"]')).to_have_attribute("aria-pressed", "true")
    page.locator("canvas").first.press("Escape")
    expect(page.locator("#editor")).to_be_hidden()
    expect(page.locator("#setBtn")).to_be_focused()  # Edit lives in Settings
    assert page.evaluate("location.hash") == ""


def test_notes_verdicts_and_pictures(valley):
    v = valley()
    page = v.open()
    page.click("#setBtn")
    page.click("#editBtn")
    pick(page, "clinic")
    page.fill("#edNotes", "Make the door <wider>")
    page.get_by_role("button", name="Needs work").click()
    expect(page.locator("#edNotes")).to_have_value("Make the door <wider>")
    page.set_input_files("#edPicFile", {"name": "door.png", "mimeType": "image/png", "buffer": DOT})
    expect(page.locator("#edPics [data-pic] img")).to_have_attribute("src", re.compile("^data:image/jpeg"))
    note = lambda: v.docs.get("review/notes", {}).get("notes", {}).get("clinic", {})
    v.until(lambda: note().get("v") == "fix" and note()["n"] == "Make the door <wider>" and len(note().get("imgs", [])) == 1, what="the note to be saved")
    assert v.docs[f"review/img-{note()['imgs'][0]}"]["item"] == "clinic"
    page.locator("#edPics [data-pic]").click()
    expect(page.get_by_role("dialog", name="Picture")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.locator("#picView")).to_have_count(0)
    page.click("#edBack")
    expect(page.locator('#edTree [data-item="clinic"] [data-verdict]')).to_have_attribute("data-verdict", "fix")

    page.set_input_files("#edPicFile", []) if page.locator("#edPicFile").count() else None
    page.evaluate("navigator.clipboard.writeText = async (t) => { window.copied = t; }")
    page.click("#edCopy")
    v.until(lambda: page.evaluate("window.copied || ''").startswith("Landfall review notes:"), what="the notes to be copied")
    assert "- Wellbeing clinic (Clinic): Needs work. Make the door <wider> [1 picture]" in page.evaluate("copied")

    v.open("#edit/clinic")
    expect(page.locator("#edNotes")).to_have_value("Make the door <wider>")
    page.locator("#edPics [data-unpic]").click()
    expect(page.locator("#edPics [data-pic]")).to_have_count(0)
    page.get_by_role("button", name="Needs work").click()  # pressing it again takes it back
    v.until(lambda: note().get("imgs") == [] and "v" not in note(), what="both to be taken back")


def test_a_file_that_isnt_a_picture(valley):
    page = valley().open("#edit/clinic")
    page.set_input_files("#edPicFile", {"name": "notes.png", "mimeType": "image/png", "buffer": b"not a picture"})
    expect(page.locator("#toast")).to_contain_text("That file isn't a picture this browser can open")


def test_an_update_keeps_what_youre_typing(valley):
    v = valley()
    page = v.open("#edit/clinic")
    page.locator("#edNotes").press_sequentially("Half a")
    v.live["points"] += 10
    with page.expect_response(re.compile("api/game$")):
        page.evaluate("document.querySelector('#waterAdd').click(); document.querySelector('#list [data-done=\"3\"]')?.click()")
    page.wait_for_timeout(500)
    page.keyboard.type(" thought")
    expect(page.locator("#edNotes")).to_have_value("Half a thought")


def test_move_turn_lift_and_put_back(valley):
    v = valley()
    page = v.open("#edit/clinic")
    move = lambda: v.layout["moves"].get("clinic")
    page.get_by_role("button", name="Turn right").click()
    page.get_by_role("button", name="Raise").click()
    page.get_by_role("button", name="Raise").click(modifiers=["Shift"])
    expect(page.locator("[data-part=height]")).to_have_text("+6 above the ground")
    v.until(lambda: move() and move().get("dy") == 6 and round(move()["a"], 3) == 0.262, what="the turn and the height")

    page.locator("#edInsp").get_by_role("button", name="Move", exact=True).click()
    expect(page.locator("#edHint")).to_contain_text("Drag anything in the valley to move it")
    page.mouse.move(400, 700)
    page.mouse.down()
    page.mouse.move(460, 700, steps=4)
    page.mouse.up()
    v.until(lambda: move()["dx"] or move()["dz"], what="the move")
    page.locator("canvas").first.press("q")
    v.until(lambda: move()["dy"] == 1, what="the lower height")
    saved = move()

    v.open("#edit/clinic")
    expect(page.locator("[data-part=height]")).to_have_text("+1 above the ground")
    assert v.layout["moves"]["clinic"] == saved
    page.get_by_role("button", name="Put it back").click()
    expect(page.get_by_role("button", name="Put it back")).to_have_count(0)
    v.until(lambda: move() is None, what="the move to be undone")


def test_swap_add_and_remove(valley):
    v = valley()
    page = v.open("#edit/walls:0")
    page.select_option("#edSwap", "cabin")
    v.until(lambda: v.layout["swaps"] == {"walls:0": "cabin"}, what="the swap")
    page.select_option("#edSwap", "")
    v.until(lambda: v.layout["swaps"] == {}, what="the original")

    page.locator('#edTools [data-tool="add"]').click()
    page.locator('#edInsp [data-add="tiny"]').click()
    expect(page.locator("#edInsp h3")).to_have_text("Tap the map where it goes")
    page.mouse.click(500, 650)
    expect(page.locator("#toast")).to_contain_text("added")
    v.until(lambda: [a["kind"] for a in v.layout["added"]] == ["tiny"], what="the new home")
    page.select_option("#edSwap", "tower")
    v.until(lambda: [a["kind"] for a in v.layout["added"]] == ["tower"], what="the other kind")

    v.open("#edit/add:1")
    page.get_by_role("button", name="Remove it").click()
    expect(page.locator("#toast")).to_contain_text("Removed")
    v.until(lambda: v.layout["added"] == [], what="it to be gone")


def test_the_editor_on_a_phone(valley):
    page = valley("phone").open("#edit/ship")
    expect(page.locator("#editor")).to_be_visible()
    page.locator('#edTools [data-tool="move"]').click()
    expect(page.locator("#edMove")).to_have_attribute("aria-pressed", "true")
    page.click("#edDone")
    expect(page.locator("#phoneList")).to_be_visible()


SAVED = {**LAYOUT, "savedAt": 5, "moves": {"clinic": {"dx": 40, "dz": -20, "a": 0.5, "dy": 3}}, "swaps": {"walls:0": "none", "ruin:1": "silo"},
         "added": [{"id": 4, "kind": "earthship", "x": -900, "z": 300}],
         "city": {"roads": [{"id": 1, "a": [-700, 100], "b": [-1000, 100]}, {"id": 2, "a": [-1000, 100], "b": [-1200, -60], "c": [-1150, 100]}],
                  "zones": [{"id": 3, "road": 1, "at": 0, "plots": [{"x": -850, "z": 240, "a": 0}, {"x": -850, "z": -40, "a": 3.14}]}],
                  "props": [{"id": 5, "kind": "workshop", "x": -620, "z": 260, "a": 0.4}, {"id": 6, "kind": "oak", "x": -560, "z": 330, "a": 0}], "extra": 60, "nid": 7}}


def test_a_saved_layout_opens_the_same(valley):
    v = valley(docs={"layout/valley": json.loads(json.dumps(SAVED))})
    page = v.open()
    v.until(lambda: v.supplies == 202, what="the layout to load")
    page.click("#setBtn")
    page.click("#editBtn")
    pick(page, "add:4")
    expect(page.locator("#edSwap")).to_have_value("earthship")
    # earned 200 and 60 extra, less two roads, two plots, a workshop and an oak
    assert v.supplies == 260 - 9 - 8 - 8 - 30 - 3
    page.click("#edBack")
    page.fill("#edSearch", "your roads")
    expect(page.locator('#edTree [data-item="city"]')).to_be_visible()
    assert v.docs["layout/valley"] == SAVED  # only opening it changes nothing


def test_a_link_to_a_building_you_added(valley):
    """On a device that hasn't seen your layout yet, the link waits for it."""
    v = valley(docs={"layout/valley": json.loads(json.dumps(SAVED))})
    page = v.open("#edit/add:4")
    expect(page.locator("#edSwap")).to_have_value("earthship")


def test_a_link_to_a_building_thats_gone(valley):
    page = valley().open("#edit/add:9")
    expect(page.locator("#edInsp h3")).to_have_text("Sky and land")


def test_a_moved_device_keeps_its_place_under_its_new_name(valley):
    """The projector's name used to hold its network address, and a saved house may still have it."""
    old = "media_player.fire_tv_10_0_0_9"
    v = valley()
    v.open().evaluate("(saved) => localStorage.setItem('landfall-house-pos-live', saved)", json.dumps({old: {"at": [2.5, 3.5], "room": "cosy"}}))
    v.docs.pop("layout/house", None)
    v.open()
    v.until(lambda: "layout/house" in v.docs, what="the house to be saved")
    devices = v.docs["layout/house"]["devices"]
    assert old not in devices
    assert devices["media_player.study_fire_tv"]["at"] == [2.5, 3.5]


def test_your_roads_are_drawn_once_when_you_come_back(valley):
    saved = {**LAYOUT, "savedAt": 5, "city": {**LAYOUT["city"], "roads": [{"id": 1, "a": [-900, 900], "b": [-900, 1200]}], "nid": 2}}
    v = valley(docs={"layout/valley": saved})
    page = v.open()
    page.wait_for_function("localStorage['landfall-layout-live']?.includes('-900')")  # the browser keeps it for next time
    v.open()
    assert page.evaluate("valleyForTests.scene.children.filter((o) => o.userData.asset === 'roads').length") == 2  # the surface and its kerbs


def test_previewing_a_ruin_reclaimed_is_in_edit(valley):
    v = valley()
    page = v.open("#edit/aban:0")
    expect(page.locator("#editor")).to_be_visible()
    page.get_by_role("button", name="Preview it reclaimed").click()
    expect(page.get_by_role("button", name="Preview it abandoned")).to_be_visible()
    assert not (v.docs.get("layout/valley", {}).get("city") or {}).get("reclaimed")  # a preview reclaims nothing


def test_edit_is_in_settings_not_the_top_bar(valley):
    page = valley().open()
    expect(page.get_by_role("button", name="Edit", exact=True)).to_have_count(0)  # no Edit tab beside Build
    expect(page.locator("#editBtn")).to_be_hidden()
    page.click("#setBtn")
    expect(page.get_by_role("button", name="Edit the valley")).to_be_visible()
