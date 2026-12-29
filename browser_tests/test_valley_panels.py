"""The valley's panels: today's list, a task's card, water, doses, settings and the camera."""
import re

import pytest
from playwright.sync_api import expect

from valley import Valley

COVERS = {"valley/", "browser_tests/valley.py"}  # what this file checks, for affected.py


@pytest.fixture
def valley(server, page_at):
    made = []

    def make(width: str = "desktop", storage: dict | None = None, **options) -> Valley:
        made.append(Valley(page_at(width, storage), server["base"], **options))
        return made[-1]

    yield make
    refused = "console: Failed to load resource: the server responded with a status of 422"  # what a test asked for with v.refuse
    assert [[e for e in v.page.errors if not (v.refuse and e.startswith(refused))] for v in made] == [[]] * len(made)


def posts(v: Valley) -> list:
    return [(path, body) for method, path, body in v.sent if method == "POST"]


def test_the_list_has_todays_sections(valley):
    page = valley().open()
    side = page.locator("#list")
    expect(side.locator("h2")).to_have_text("Today in the colony")
    expect(side.locator("[data-part=sum]")).to_have_text("3 to do, 1 high, 1 done, 3 supplies earned")
    expect(side.locator("h3")).to_have_text(["Focus", "Schedule", "Carried over", "Also today"])
    expect(side.locator("details summary")).to_have_text(["Done today (1)", "Coming up this week (1)"])
    expect(side.get_by_text("Review <b>the copy</b>")).to_be_visible()  # shown as typed, never as a page's code
    expect(side.locator('[data-key="task:2"] small')).to_have_text("Projects, planned, overdue, waiting on Copy from Sam")
    expect(side.locator("li[data-now]")).to_contain_text("until 2:00pm, on now")

    side.get_by_role("button", name="Home", exact=True).click()
    expect(side.locator("h3")).to_have_text(["Carried over"])
    expect(side.locator('[data-ctx="home"]')).to_be_focused()

    side.locator("summary", has_text="Done today").click()
    side.get_by_role("tab", name="Colony").click()
    expect(side.locator("dl div")).to_have_text(["Water3 of 8", "Battery74%", "Solar1.2 kW", "WeatherSunny", "DeeDocked"])
    expect(side.locator('[data-key="clinic"] small')).to_have_text("1 dose due now")
    side.get_by_role("tab", name="Tasks").click()
    expect(side.locator("details[data-fold=done]")).to_have_attribute("open", "")  # stays open


def test_finish_reopen_and_undo(valley):
    v = valley()
    page = v.open()
    before = v.supplies
    page.get_by_role("button", name="Finish Write the test plan").click()
    expect(page.locator("#toast")).to_contain_text("Finished: Write the test plan. +5 supplies")
    v.until(lambda: v.supplies == before + 5, what="the supplies")
    expect(page.locator("#list [data-part=sum]")).to_contain_text("2 to do, 2 done")
    page.wait_for_timeout(1500)  # the valley looks again soon after each change, and that has to land first
    page.locator("#toast").get_by_role("button", name="Undo").click()
    expect(page.locator("#toast")).to_be_hidden()
    v.until(lambda: v.supplies == before, what="the supplies to go back")
    v.until(lambda: posts(v) == [("items/1/complete", None), ("items/1/reopen", None)], what="both to be sent")

    page.locator("summary", has_text="Done today").click()
    page.get_by_role("button", name="Reopen Book the gutter clean").click()
    v.until(lambda: v.supplies == before - 3, what="the supplies to go down")
    expect(page.locator("details[data-fold=done]")).to_have_count(0)


def test_undo_puts_a_task_back_in_focus(valley):
    v = valley()
    page = v.open()
    page.locator('#list [data-key="task:1"]').click()
    expect(page.locator("#list").get_by_role("button", name="Take out of focus")).to_be_visible()
    page.locator("#list").get_by_role("button", name="Finish").click()
    page.locator("#toast").get_by_role("button", name="Undo").click()
    expect(page.locator("#list").get_by_role("button", name="Take out of focus")).to_be_visible()


def test_an_undo_waits_out_a_change_in_stimworld(valley):
    """The valley looks again just after you finish something. What it finds is offered after the undo, not over it."""
    v = valley()
    page = v.open()
    before = v.supplies
    v.live["tasks"].append({**v.live["tasks"][2], "id": 5, "title": "Wash the car"})
    with page.expect_response(re.compile("api/game$")):
        page.get_by_role("button", name="Finish Write the test plan").click()
    page.wait_for_timeout(300)
    toast = page.locator("#toast")
    expect(toast).to_contain_text("Finished: Write the test plan")
    toast.get_by_role("button", name="Undo").click()
    v.until(lambda: v.supplies == before, what="the supplies to go back")
    expect(toast).to_contain_text("Your tasks have changed in Stimworld")
    expect(toast.get_by_role("button", name="Show them")).to_be_visible()


def test_an_undo_stimworld_refuses_says_so(valley):
    v = valley()
    page = v.open()
    before = v.supplies
    v.refuse.add("items/1/reopen")
    page.get_by_role("button", name="Finish Write the test plan").click()
    page.locator("#toast").get_by_role("button", name="Undo").click()
    expect(page.locator("#toast")).to_contain_text("Stimworld didn't undo that")
    expect(page.locator("#list [data-part=sum]")).to_contain_text("2 to do, 2 done")  # still finished, here and there
    assert v.supplies == before + 5


def test_a_finish_stimworld_refuses_can_be_tried_again(valley):
    v = valley()
    page = v.open()
    before = v.supplies
    v.refuse.add("items/1/complete")
    page.get_by_role("button", name="Finish Write the test plan").click()
    expect(page.locator("#toast")).to_contain_text("Stimworld didn't take that")
    expect(page.locator("#list [data-part=sum]")).to_contain_text("3 to do")
    assert v.supplies == before
    v.refuse.clear()
    page.get_by_role("button", name="Finish Write the test plan").click()
    v.until(lambda: v.supplies == before + 5, what="the supplies")
    v.refuse.add("nothing else")  # the first refusal is still in the page's log


def test_two_quick_finishes_both_count(valley):
    v = valley()
    page = v.open()
    before = v.supplies
    page.evaluate("""() => { for (const id of [1, 3]) document.querySelector(`#list [data-done="${id}"]`).click(); }""")
    v.until(lambda: v.supplies == before + 8, what="both to count")
    v.until(lambda: sorted(p for p, _ in posts(v)) == ["items/1/complete", "items/3/complete"], what="both to be sent")


def test_a_tasks_card(valley):
    v = valley()
    page = v.open()
    side = page.locator("#list")
    side.locator('[data-key="task:1"]').click()
    expect(side.locator("[data-part=kind]")).to_have_text("Work district, in focus")
    expect(side.locator("h2")).to_have_text("Write the test plan")
    rows = dict(zip(side.locator("dt").all_inner_texts(), side.locator("dd").all_inner_texts()))
    assert rows == {"Earns": "5 supplies when it's done", "Stream": "Projects", "Importance": "High", "Stage": "Planned", "Estimate": "90 min"}
    expect(side.locator("#close")).to_be_focused()

    side.get_by_role("button", name="Take out of focus").click()
    expect(side.locator("[data-part=kind]")).to_have_text("Work district")
    side.get_by_role("button", name="Start a 25 min shift").click()
    expect(page.locator("#shift")).to_contain_text(re.compile(r"Shift 2[45]:\d\d"))
    expect(side.get_by_role("button", name="Stop the shift")).to_be_visible()
    side.get_by_role("button", name="Stop the shift").click()
    expect(page.locator("#shift")).to_be_hidden()
    side.get_by_role("button", name="Finish it").click()
    expect(side.get_by_role("button", name="Reopen")).to_be_visible()
    v.until(lambda: posts(v) == [("items/1/markers", {"focus": False}), ("timer/start", {"item_id": 1, "mode": "pomodoro"}),
                                    ("timer/stop", None), ("items/1/complete", None)], what="each to be sent")

    side.locator("#close").click()
    expect(side.locator("h2")).to_have_text("Today in the colony")
    side.locator('[data-key="task:2"]').click()
    expect(side.locator("dl")).to_contain_text("Write the test plan")  # what it needs first


def test_a_refused_change_says_so(valley):
    v = valley()
    v.refuse = {"items/3/complete", "wellbeing/water"}
    page = v.open()
    page.get_by_role("button", name="Finish Clean the green bin").click()
    expect(page.locator("#toast")).to_contain_text("Stimworld didn't take that: try again")
    page.click("#waterAdd")
    expect(page.locator("#toast")).to_contain_text("Wellbeing didn't take that: try again")
    page.errors[:] = [e for e in page.errors if "422" not in e]  # the browser reports each refusal


def test_water_and_doses(valley):
    v = valley()
    page = v.open()
    expect(page.locator("#dayLine")).to_have_text("Day 12 in the valley")
    expect(page.locator("#chips")).to_contain_text("Vitamin D due now")
    expect(page.locator("#water")).to_contain_text("Water 3 of 8 glasses")
    page.get_by_role("button", name="+1 glass").click()
    expect(page.locator("#water")).to_contain_text("Water 4 of 8 glasses")
    expect(page.locator("#water [data-full]")).to_have_count(4)
    expect(page.locator("#toast")).to_contain_text("Water logged: 4 of 8 glasses")

    badge = page.locator('[data-notices="clinic"]')  # a small icon over the clinic, not the note itself
    expect(badge).to_have_attribute("aria-label", "Clinic: 2 notifications")
    expect(page.locator("#notices")).to_be_hidden()
    page.evaluate("document.querySelector('[data-notices=clinic]').click()")  # it follows the clinic about the screen
    box = page.locator("#notices")
    expect(box).to_contain_text("Vitamin D 1 tablet is due")
    expect(box).to_contain_text("Fish oil is running low")
    box.get_by_role("button", name="Taken").click()
    expect(page.locator("#toast")).to_contain_text("Vitamin D logged as taken")
    expect(badge).to_have_attribute("aria-label", "Clinic: 1 notification")
    expect(page.locator("#chips")).to_contain_text("Iron due 6:00pm")
    assert posts(v) == [("wellbeing/water", {"amount": 1}), ("game/dose", {"tracker": 18})]


def test_notifications_are_cleared_from_their_building(valley):
    v = valley()
    page = v.open()
    expect(page.locator("#clinicNote")).to_have_count(0)  # no note over the clinic any more
    plaza = page.locator('[data-notices="plaza"]')
    expect(plaza).to_have_attribute("aria-label", "Gazebo: 1 notification")
    page.evaluate("document.querySelector('[data-notices=clinic]').click()")
    box = page.locator("#notices")
    box.locator("li", has_text="Fish oil").get_by_role("button", name="Clear").click()
    expect(box).not_to_contain_text("Fish oil")
    box.get_by_role("button", name="Clear all").click()
    expect(box).to_be_hidden()
    expect(page.locator('[data-notices="clinic"]')).to_have_count(0)
    assert posts(v) == []  # clearing only tidies the valley: nothing is logged
    v.open()
    expect(page.locator('[data-notices="clinic"]')).to_have_count(0)  # still cleared when you come back
    expect(page.locator('[data-notices="plaza"]')).to_have_count(1)
    page.evaluate("document.querySelector('[data-notices=plaza]').click()")
    expect(page.locator("#notices")).to_contain_text("Sprint review is on now")
    page.keyboard.press("Escape")
    expect(page.locator("#notices")).to_be_hidden()


def test_snoozing_a_dose(valley):
    v = valley()
    page = v.open()
    page.evaluate("document.querySelector('[data-notices=clinic]').click()")
    page.locator("#notices").get_by_role("button", name="Snooze").click()
    expect(page.locator("#toast")).to_contain_text("Vitamin D: reminder snoozed for 15 minutes")
    expect(page.locator("#notices")).not_to_contain_text("Vitamin D")
    assert posts(v) == [("game/dose", {"reminder": 7, "answer": "snooze"})]


def test_places_and_their_previews(valley):
    page = valley().open()
    side = page.locator("#list")
    side.get_by_role("tab", name="Colony").click()
    for key, title in [("stores", "Supplies"), ("power", None), ("plaza", None), ("ship", None), ("oasis", None)]:
        side.locator(f'[data-key="{key}"]').click()
        expect(side.locator("h2")).not_to_have_text("Today in the colony")
        if title:
            expect(side.locator("h2")).to_have_text(title)
        side.locator("#close").click()
        expect(side.locator(f'[data-key="{key}"]')).to_be_focused()
    side.locator('[data-key="clinic"]').click()
    side.get_by_role("button", name="Tier 3").click()
    expect(side.get_by_role("button", name="Tier 3")).to_have_attribute("aria-pressed", "true")
    side.get_by_role("button", name="Back to real progress").click()
    expect(side.get_by_role("button", name="Back to real progress")).to_have_count(0)
    side.locator("#close").click()

    side.locator('[data-key^="ruin:"]').click()
    expect(side.get_by_role("button", name="Preview it reclaimed")).to_have_count(0)  # previewing is in Edit
    chip = page.locator("#chips").get_by_text(re.compile(r"^Supplies")); supplies = chip.inner_text()
    side.get_by_role("button", name=re.compile(r"^Reclaim it for \d+ supplies$")).click()
    expect(side.locator("[data-part=kind]")).to_have_text("Reclaimed")
    expect(chip).not_to_have_text(supplies)  # it cost supplies
    assert page.evaluate("JSON.parse(localStorage['landfall-layout-live'] || localStorage['landfall-layout']).city.reclaimed")[0].startswith("ruin:")
    side.get_by_role("button", name=re.compile(r"^Let it go wild again")).click()
    expect(side.locator("[data-part=kind]")).to_have_text("Abandoned, overgrown")
    expect(chip).to_have_text(supplies)  # and they come back
    side.get_by_role("button", name="Demolish").click()
    expect(side.locator("[data-part=kind]")).to_have_text("Cleared")
    side.locator("#buildSel").select_option("cabin")
    expect(side.locator("[data-part=kind]")).to_have_text("Built by the colony")
    assert list(page.evaluate("JSON.parse(localStorage['landfall-structs'])").values()) == ["cabin"]
    side.get_by_role("button", name="Bring back the original").click()
    assert page.evaluate("localStorage['landfall-structs']") == "{}"


def test_settings(valley):
    page = valley().open()
    page.click("#setBtn")
    expect(page.locator("#settings")).to_be_visible()
    expect(page.locator("#look")).to_be_focused()
    expect(page.locator("#dataLine")).to_contain_text("Live from Stimworld")
    expect(page.locator("#connectBtn")).to_be_hidden()
    page.select_option("#look", "watercolour")
    page.select_option("#timeSel", "22.5")
    page.keyboard.press("Escape")
    expect(page.locator("#settings")).to_be_hidden()
    expect(page.locator("#setBtn")).to_be_focused()
    page.click("#setBtn")
    page.mouse.click(300, 500)
    expect(page.locator("#settings")).to_be_hidden()
    page.reload()
    expect(page.locator("#loading")).to_have_count(0, timeout=60_000)
    expect(page.locator("#look")).to_have_value("watercolour")


def test_the_list_on_a_phone(valley):
    page = valley("phone").open()
    expect(page.locator("#list")).to_be_hidden()
    page.click("#phoneList")
    expect(page.locator("#list")).to_be_visible()
    page.locator('#list [data-key="task:3"]').click()
    expect(page.locator("#list h2")).to_have_text("Clean the green bin")
    expect(page.locator("#phoneList")).to_be_hidden()


def test_closing_the_list_on_a_phone(valley):
    page = valley("phone").open()
    opens, closes = page.locator("#phoneList"), page.get_by_role("button", name="Close", exact=True)
    opens.click()
    closes.click()
    expect(page.locator("#list")).to_be_hidden()
    expect(opens).to_be_focused()
    opens.click()
    page.locator("#list h2").click()  # somewhere that can't hold the focus
    page.keyboard.press("Escape")
    expect(page.locator("#list")).to_be_hidden()

    opens.click()
    page.locator('#list [data-key="task:3"]').click()  # from a task's card, it closes that too
    closes.click()
    expect(page.locator("#list")).to_be_hidden()
    expect(opens).to_be_visible()


def test_the_notifications_fit_on_a_phone(valley):
    page = valley("phone").open()
    page.evaluate("document.querySelector('[data-notices=clinic]').click()")
    note = page.locator("#notices")
    expect(note).to_be_visible()
    box = note.bounding_box()
    assert box["x"] >= 0 and box["x"] + box["width"] <= page.viewport_size["width"]


def test_a_wide_screen_has_no_close_button(valley):
    page = valley("phone").open()
    page.click("#phoneList")
    page.set_viewport_size({"width": 1200, "height": 800})  # turned or widened with the list open
    expect(page.locator("#list")).to_be_visible()
    expect(page.get_by_role("button", name="Close", exact=True)).to_be_hidden()


def test_changed_tasks_are_offered_not_forced(valley):
    """Stimworld's tasks change while you're here: the readings follow, and the new tasks wait for you to ask."""
    v = valley()
    page = v.open()
    v.live["tasks"].append({**v.live["tasks"][2], "id": 5, "title": "Wash the car"})
    v.live["power"]["battery"] = 41
    page.click("#waterAdd")
    page.get_by_role("button", name="Finish Clean the green bin").click()  # a change of ours asks Stimworld again
    expect(page.locator("#toast")).to_contain_text("Your tasks have changed in Stimworld", timeout=10_000)
    expect(page.locator("#list")).not_to_contain_text("Wash the car")
    page.locator("#toast").get_by_role("button", name="Show them").click()
    expect(page.locator("#list")).to_contain_text("Wash the car", timeout=60_000)
    page.get_by_role("tab", name="Colony").click()
    expect(page.locator("#list dl")).to_contain_text("41%")


def test_a_sample_day_without_stimworld(server, page_at):
    page = page_at("desktop")
    page.add_init_script("Object.defineProperty(window, 'STIMWORLD', { get: () => undefined, set: () => {} });")
    page.goto(f"{server['base']}landfall")
    expect(page.locator("#loading")).to_have_count(0, timeout=60_000)
    expect(page.locator("#sample")).to_be_visible()
    expect(page.locator("#list")).to_contain_text("Write the UAT test plan")
    page.click("#setBtn")
    expect(page.locator("#dataLine")).to_have_text("Data: Sample day: nothing here is saved.")
    expect(page.locator("#connectBtn")).to_be_visible()
    assert page.errors == []


def test_blocked_storage_still_opens(server, page_at):
    page = page_at("desktop")
    page.add_init_script("for (const n of ['getItem', 'setItem', 'removeItem']) Storage.prototype[n] = () => { throw new Error('blocked'); };")
    page.goto(f"{server['base']}landfall")
    expect(page.locator("#loading")).to_have_count(0, timeout=60_000)
    page.click("#setBtn")
    page.select_option("#look", "pixel")
    page.keyboard.press("Escape")
    assert page.errors == []


def test_reclaim_shows_even_when_you_are_short(valley):
    v = valley()
    v.live["points"] = 10  # not enough for any ruin
    page = v.open()
    side = page.locator("#list")
    side.get_by_role("tab", name="Colony").click()
    side.locator('[data-key^="ruin:"]').click()
    button = side.get_by_role("button", name=re.compile(r"^Reclaim it for \d+ supplies$"))
    expect(button).to_be_visible()  # the option is always there
    expect(button).to_be_disabled()
    expect(side.get_by_text(re.compile(r"^\d+ more needed$"))).to_be_visible()
