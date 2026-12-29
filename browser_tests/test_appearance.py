"""Settings → Appearance: text size and spacing change the whole app, follow the account, and never make phone buttons too small to hit."""
from playwright.sync_api import expect

from conftest import api, settle
from test_settings import open_settings

COVERS = {"AppearanceCard", "Swatch", "Switch"}  # what this file checks, for affected.py
EM = {"X-Remote-User-Id": "u-em", "X-Remote-User-Display-Name": "Em"}


def root(page, name):
    return page.evaluate(f"getComputedStyle(document.documentElement).getPropertyValue('{name}').trim()")


def title_px(page):
    return page.evaluate("parseFloat(getComputedStyle(document.querySelector('#view li[data-id] [class*=title]')).fontSize)")


def row_px(page):
    return page.evaluate("document.querySelector('#view li[data-id]').getBoundingClientRect().height")


def test_larger_text_and_compact_spacing_change_the_app_and_stay(server, page_at):
    base = server["base"]
    api(base, "PUT", "appearance", {"text": 1, "space": 1})
    task = api(base, "POST", "items", {"title": "Mow the lawn", "context": "home"})["item"]
    api(base, "PATCH", f"items/{task['id']}", {"planned_day": api(base, "GET", "state")["today"]})
    page = page_at("desktop")
    page.goto(f"{base}#/today")
    settle(page)
    before_text, before_row = title_px(page), row_px(page)
    open_settings(page, server, "appearance")
    card = page.locator("#card-appearance")
    card.get_by_role("radiogroup", name="Spacing").get_by_role("radio", name="Compact").click()
    expect(page.locator("html")).to_have_attribute("data-space", "0.75")
    page.goto(f"{base}#/today")
    settle(page)
    assert row_px(page) < before_row  # Compact on its own: rows sit closer
    page.goto(f"{base}#/settings")
    settle(page)
    sizes = card.get_by_role("radiogroup", name="Text size")
    if not sizes.is_visible():  # the card remembers being open
        card.get_by_role("button").first.click()
    sizes.get_by_role("radio", name="Larger").click()
    expect(page.locator("html")).to_have_attribute("data-text", "1.1")
    assert root(page, "--sw-text") == "1.1" and root(page, "--sw-space") == "0.75"
    assert api(base, "GET", "state")["appearance"]["text"] == 1.1
    page.goto(f"{base}#/today")
    page.reload()
    settle(page)
    assert root(page, "--sw-text") == "1.1"  # kept, from the account
    assert abs(title_px(page) - before_text * 1.1) < 0.2
    api(base, "PUT", "appearance", {"text": 1, "space": 1})


def test_largest_and_roomy_still_fit_a_phone(server, page_at):
    base = server["base"]
    api(base, "PUT", "appearance", {"text": 1.25, "space": 1.25})
    page = page_at("phone")
    first = next(i for i in api(base, "GET", "state")["items"] if i["status"] == "open")
    for address in ("#/today", "#/v/calendar/week", f"#/today?task={first['id']}"):
        page.goto(f"{base}{address}")
        settle(page)
        wide = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
        assert wide <= 0, f"{address} scrolls sideways by {wide}px"
    small = page.evaluate("""() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => {
        const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, hit = (dx, dy) => {
          const at = document.elementFromPoint(x + dx, y + dy); return at === b || b.contains(at); };
        return r.top > 0 && r.bottom < innerHeight && r.left > 20 && r.right < innerWidth - 20 && r.height < 40 && !(hit(0, -19) && hit(0, 19)) ? b.getAttribute('aria-label') || b.textContent : null;
      }).filter(Boolean)""")
    assert small == [], f"too small to hit on a phone: {small}"
    api(base, "PUT", "appearance", {"text": 1, "space": 1})


def test_another_account_on_this_browser_gets_its_own(server, page_at):
    base = server["base"]
    api(base, "GET", "state", headers=EM)
    api(base, "PUT", "appearance", {"text": 1.25})
    page = page_at("desktop", headers=EM, local_storage={"sw-appearance": '{"user": null, "text": 1.25, "space": 1}'})
    page.goto(f"{base}#/today")
    settle(page)
    assert root(page, "--sw-text") == "1"
    api(base, "PUT", "appearance", {"text": 1})


def primary(page, context, theme="light"):
    return page.evaluate("""([c, t]) => { const r = document.documentElement, was = [r.dataset.context, r.dataset.theme];
      r.dataset.context = c; r.dataset.theme = t; const v = getComputedStyle(r).getPropertyValue('--md-sys-color-primary').trim();
      [r.dataset.context, r.dataset.theme] = was; return v; }""", [context, theme])


def test_your_own_colours(server, page_at):
    base = server["base"]
    api(base, "PUT", "appearance", {"colours": {"home": None, "work": None, "both": None}, "same": False})
    page = page_at("desktop")
    open_settings(page, server, "appearance")
    stock = {(c, t): primary(page, c, t) for c in ("home", "work", "both", "break") for t in ("light", "dark")}
    card = page.locator("#card-appearance")
    card.get_by_label("Home colour").evaluate("(el) => { el.value = '#336699'; el.dispatchEvent(new Event('change')); }")
    page.wait_for_function("() => document.getElementById('sw-colours')")
    for theme in ("light", "dark"):
        assert primary(page, "home", theme) != stock[("home", theme)]
        assert primary(page, "work", theme) == stock[("work", theme)]
        assert primary(page, "break", theme) == stock[("break", theme)]  # a break keeps its quiet look
    assert api(base, "GET", "state")["appearance"]["colours"]["home"] == "#336699"
    page.reload()
    settle(page)
    assert primary(page, "home") != stock[("home", "light")]  # kept, from the account
    if not card.get_by_label("Same colour everywhere").is_visible():  # the card remembers being open
        card.get_by_role("button").first.click()
    card.get_by_label("Same colour everywhere").click()
    page.wait_for_function("() => document.getElementById('sw-colours')?.textContent.includes('data-context=\"work\"')")
    assert primary(page, "work") == primary(page, "both") == primary(page, "home")
    card.get_by_role("button", name="Back to Stimworld's colours").click()
    page.wait_for_function("() => !document.getElementById('sw-colours')")
    assert {(c, t): primary(page, c, t) for c, t in stock} == stock
