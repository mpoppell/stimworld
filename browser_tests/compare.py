"""Shows that two copies of Stimworld look the same: python compare.py OLD_DIR NEW_DIR [--out DIR]

Each folder is a whole copy of the project. Both copies are given the same recorded data, with the browser's
clock stopped at the moment it was recorded, so any difference comes from the code. It compares pictures of
every view and every panel of the valley at phone and desktop width, a fingerprint of everything in the valley's
3D scene, and pictures of the valley in each look by day and night. Exits with 3 if anything differs, and saves both pictures to look at.

It compares the screens only: both copies are answered by the old server, so a change in the server
never shows here. The tests in stimworld/tests are for that.
"""
from __future__ import annotations

import argparse
import base64
import copy
import io
import re
import sys
import tempfile
from concurrent.futures import ProcessPoolExecutor
from datetime import datetime, timedelta
from multiprocessing import get_context
from pathlib import Path
from urllib.error import HTTPError
from zoneinfo import ZoneInfo

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

from conftest import HA_TZ, WIDTHS, _ignored, api, run_stand_in_ha, seed, start_server
from valley import LIVE, Valley

HOOK = (Path(__file__).parent / "valley_print.js").read_text()
FRAME = "requestAnimationFrame(frame);"  # 0.32 and before: the page's own script, which starts drawing with this line


def _panel(page, seeds):
    _search(page, seeds)  # found by search, because it isn't on every page at every width
    page.keyboard.type(seeds["asana"]["title"])
    page.wait_for_timeout(200)
    page.keyboard.press("Enter")
    page.locator("#panel").get_by_text("Notes / Next Steps").first.wait_for()


def _connect(page, seeds):
    _panel(page, seeds)
    page.locator("#panel").get_by_role("button", name=re.compile("Connect")).first.click()
    page.wait_for_selector("dialog[open]")


def _to_end(page):
    """The rest of an open sheet, which is longer than the screen."""
    page.wait_for_timeout(300)
    page.evaluate("const p = document.querySelector('#panel'); p.scrollTop = p.scrollHeight")
    page.wait_for_timeout(200)


def _panel_more(page, seeds):
    _panel(page, seeds)
    page.locator("#panel summary", has_text="More details").click()
    _to_end(page)


def _links_panel(page, seeds):
    page.evaluate(f"openPanel({seeds['fence']['id']})")
    _to_end(page)


def _thing(page, seeds):
    page.evaluate(f"openThingPanel({seeds['drill']['id']})")
    page.wait_for_timeout(300)


def _thing_more(page, seeds):
    _thing(page, seeds)
    _to_end(page)


def _thing_connect(page, seeds):
    _thing(page, seeds)
    page.locator("#panel").get_by_role("button", name="Connect", exact=True).first.click()
    page.locator("dialog[open]").wait_for()


def _add_thing(page, _):
    page.get_by_role("button", name="Add", exact=True).click()
    page.locator("dialog[open]").wait_for()


def _planner(page, _):
    page.evaluate("(document.querySelector('[data-plan]') || [...document.querySelectorAll('[role=radio]')].find((e) => e.textContent.trim() === 'Plan')).click()")
    page.wait_for_selector("dialog[open], section[aria-label='Planning']")  # the pop-up before 0.72, planning in the Day view since


def _outline(page, seeds):
    page.evaluate(f"openOutline('task', {seeds['fence']['id']})")
    page.locator("dialog[open]").wait_for()


def _event(page, _):
    page.evaluate("openEventMeeting(S.agenda.events.find((e) => !e.all_day))")
    page.locator("dialog[open]").wait_for()


def _open_cards(*names):
    def go(page, _):
        for name in names:
            page.locator(f"#card-{name}").get_by_role("button").first.click()
        page.wait_for_timeout(300)
    return go


def _gmail_setup(page, _):
    page.locator("#card-connections li", has_text="Gmail").get_by_role("button", name="Set up").click()
    page.wait_for_timeout(300)


def _next_week(page, _):
    page.get_by_role("button", name="Next week").click()
    page.wait_for_timeout(200)


def _search(page, _):
    page.keyboard.press("Control+k")
    page.wait_for_timeout(200)


def _filters(page, _):
    if page.viewport_size["width"] < 600:  # a phone shows the filters only when asked
        page.keyboard.press("Control+k")
        page.keyboard.type("Search and filter")
        page.keyboard.press("Enter")
    else:
        page.get_by_role("button", name="Filter and sort").click()
    page.get_by_role("button", name="Focus", exact=True).click()
    page.wait_for_timeout(200)


def _context(page, _):
    page.get_by_role("button", name=re.compile("^Showing|^Chosen")).locator("visible=true").click()


def _adding(page, _):
    page.keyboard.press("n")
    page.wait_for_timeout(300)


def _opened(page, seeds):
    page.evaluate(f"revealThing({seeds['drill']['id']})")
    page.wait_for_timeout(300)


def _column(page, _):
    page.locator("thead").get_by_role("button", name="Kind").click()
    page.wait_for_timeout(300)


def _rules(page, _):
    page.get_by_role("button", name="Rules", exact=True).click()
    page.wait_for_timeout(300)


# name: (address, saved browser settings, Home/Work/Both, what to do before the picture)
VIEWS = {
    "today": ("today", {}, "both", None),
    "week": ("week", {}, "both", None),
    "whole-week": ("week", {"sw.weekdays.both": "all", "sw.weekdays.work": "work"}, "both", _next_week),
    "day": (lambda when: f"week/{when.date()}", {}, "both", None),
    "streams": ("streams", {}, "both", None),
    "blueprint-tree": ("blueprint", {"sw-bp-mode": "tree"}, "both", None),
    "blueprint-table": ("blueprint", {"sw-bp-mode": "table"}, "both", None),
    "blueprint-opened": ("blueprint", {"sw-bp-mode": "tree"}, "both", _opened),
    "blueprint-column": ("blueprint", {"sw-bp-mode": "table", "sw.theme": "dark"}, "both", _column),
    "blueprint-rules": ("blueprint", {"sw-bp-mode": "tree"}, "both", _rules),
    "settings": ("settings", {}, "both", None),
    "settings-open": ("settings", {}, "both", _open_cards("home-work", "calendars", "pomodoro", "notifications")),
    "settings-more": ("settings", {}, "both", _open_cards("appearance", "email", "streams", "more")),
    "gmail-setup": ("settings", {}, "both", _gmail_setup),
    "wall": ("display", {}, "both", None),
    "dark": ("today", {"sw.theme": "dark"}, "both", None),
    "home": ("today", {}, "home", None),
    "work-dark": ("today", {"sw.theme": "dark"}, "work", None),
    "task-panel": ("today", {}, "both", _panel),
    "task-more": ("today", {}, "both", _panel_more),
    "task-links": ("today", {}, "both", _links_panel),
    "thing-panel": ("blueprint", {"sw-bp-mode": "tree"}, "both", _thing),
    "thing-more": ("blueprint", {"sw-bp-mode": "tree"}, "both", _thing_more),
    "thing-connect": ("blueprint", {"sw-bp-mode": "tree"}, "both", _thing_connect),
    "add-thing": ("blueprint", {"sw-bp-mode": "tree"}, "both", _add_thing),
    "connect": ("today", {}, "both", _connect),
    "planner": ("today", {}, "both", _planner),
    "outline": ("today", {}, "both", _outline),
    "event": ("today", {}, "both", _event),
    "search": ("today", {}, "both", _search),
    "filters": ("today", {}, "both", _filters),
    "context": ("today", {}, "both", _context),
    "adding": ("streams", {}, "both", _adding),
    "timing": ("today", {}, "home", None),
    "break": ("week", {}, "work", None),
}
# views that need a timer running
TIMERS = {"timing": {"status": "running", "phase": "focus", "phase_name": "Focus"}, "break": {"status": "paused", "phase": "short_break", "phase_name": "Short break"}}
LOOKS = ("diorama", "storybook", "pixel", "watercolour")
VALLEY = [(look, hour) for hour in (13, 22) for look in LOOKS]


def _click(*selectors):
    def go(page):
        for selector in selectors:
            page.locator(selector).first.click()
            page.wait_for_timeout(100)
    return go


def _side(*selectors):
    """Something in the list, which a phone opens with a button first."""
    return lambda page: _click(*(["#phoneList"] if page.viewport_size["width"] < 900 else []), *selectors)(page)


def _toast(page):
    _side('#list [data-done="3"]')(page)
    page.locator("#toast button").wait_for()


def _dragged_hour(page):
    page.locator("#edHour").fill("6.5")


# the valley's panels, over a blank background. name: (address, what to do before the picture)
PANELS = {
    "valley-list": ("", _side()),
    "valley-list-open": ("", _side("details[data-fold=done] summary", "details[data-fold=soon] summary")),
    "valley-colony": ("", _side('[data-tab="colony"]')),
    "valley-task": ("", _side('#list [data-key="task:1"]')),
    "valley-task-done": ("", _side("details[data-fold=done] summary", '#list [data-key="task:4"]')),
    "valley-clinic": ("", _side('[data-tab="colony"]', '#list [data-key="clinic"]')),
    "valley-stores": ("", _side('[data-tab="colony"]', '#list [data-key="stores"]')),
    "valley-ruin": ("", _side('[data-tab="colony"]', '#list [data-key^="ruin:"]')),
    "valley-cleared": ("", _side('[data-tab="colony"]', '#list [data-key^="ruin:"]', "#demolish")),
    "valley-toast": ("", _toast),
    "valley-settings": ("", _click("#setBtn")),
    "valley-build": ("", _click("#buildBtn")),
    "valley-build-road": ("", _click("#buildBtn", '#bbTools [data-tool="road"]')),
    "valley-build-deco": ("", _click("#buildBtn", '#bbTools [data-tool="deco"]', '#bbPal [data-kind="lamp"]')),
    "valley-edit-type": ("#edit/type:homes", None),
    "valley-edit-item": ("#edit/clinic", _click("#edInsp details summary")),
    "valley-edit-notes": ("#edit/ship", None),
    "valley-edit-swap": ("#edit/walls:0", _click('#edTools [data-tool="move"]')),
    "valley-edit-add": ("#edit/ship", _click('#edTools [data-tool="add"]', '#edInsp [data-add="tiny"]')),
    "valley-edit-tree": ("#edit/type:homes", _click("#edBack", '#edTree [data-exp="reclaimed"]', '#edTree [data-exp^="reclaimed|"]')),
    "valley-edit-dawn": ("#edit/stores", _dragged_hour),
}
PANEL_DOCS = {"review/notes": {"savedAt": 1, "notes": {
    "ship": {"v": "actioned", "n": "Wider door"}, "home:cabin": {"v": "fix", "n": "Steeper roof"}, "home:tower": {"v": "ok"}, "type:homes": {"v": "unsure"}}}}


def differs(a: bytes, b: bytes, shades: int = 1, share: float = 0) -> str | None:
    """What's different between two pictures, or None when they look the same.
    Two versions of three.js never draw quite alike, so between them it takes more shades, over more of the picture."""
    if a == b:
        return None
    one, two = (Image.open(io.BytesIO(x)).convert("RGB") for x in (a, b))
    if one.size != two.size:
        return f"size {one.size} became {two.size}"
    diff = ImageChops.difference(one, two)
    # drawing the same page twice can round a pixel one shade up or down, so only two shades or more count
    diff = diff.point(lambda shade: shade if shade > shades else 0)
    if not diff.getbbox():
        return None
    red, green, blue = diff.split()
    counts = ImageChops.lighter(ImageChops.lighter(red, green), blue).histogram()
    if sum(counts[1:]) <= share * sum(counts):
        return None
    return f"{sum(counts[1:])} pixels ({100 * sum(counts[1:]) / sum(counts):.2f}%) changed, inside {diff.getbbox()}"


class Copy:
    """One copy of Stimworld in the browser, answered from `recorded` instead of its own live data."""

    def __init__(self, browser, base: str, recorded: dict, source: str):
        self.browser, self.base, self.recorded, self.source = browser, base, recorded, source

    def _answer(self, route, context: str, timer: dict) -> None:
        path = route.request.url[len(self.base):]
        if route.request.method != "GET" or path == "api/stream":
            return route.abort()
        if path not in self.recorded:
            try:
                self.recorded[path] = api(self.source, "GET", path[4:])
            except HTTPError:  # an address only the new code has
                self.recorded[path] = api(self.base, "GET", path[4:])
        body = self.recorded[path]
        if path == "api/state":
            body = {**body, "context": {**body["context"], "context": context}, "timer": {**body["timer"], **timer}}
        route.fulfill(json=body)

    def _page(self, width: str, when: datetime, settings: dict, context: str, timer: dict = {}):
        ctx = self.browser.new_context(**WIDTHS[width], reduced_motion="reduce")
        page = ctx.new_page()
        page.errors = []
        page.on("pageerror", lambda e: page.errors.append(f"page error: {e}"))
        # refused calls are ours: live updates are off here
        page.on("console", lambda m: m.type == "error" and not _ignored(m) and "ERR_FAILED" not in m.text
                and page.errors.append(f"console: {m.text}"))
        page.clock.set_fixed_time(when)
        ctx.add_init_script("".join(f"localStorage.setItem({k!r}, {v!r});" for k, v in settings.items()))
        ctx.route(re.compile(r"https://fonts\.(googleapis|gstatic)\.com/.*"), lambda r: r.abort())
        ctx.route(re.compile(re.escape(self.base) + "api/.*"), lambda r: self._answer(r, context, timer))
        return ctx, page

    def view(self, name: str, width: str, when: datetime, seeds: dict) -> bytes:
        address, settings, context, before = VIEWS[name]
        timer = TIMERS.get(name) and {**TIMERS[name], "mode": "pomodoro", "round": 2, "rounds": 4, "remaining": 754, "item_id": seeds["fence"]["id"],
                                      "ends_at": (when + timedelta(seconds=754)).isoformat() if name == "timing" else None}
        ctx, page = self._page(width, when, settings, context, timer or {})
        page.goto(f"{self.base}#/{address(when) if callable(address) else address}")
        page.locator("#view > *").first.wait_for(state="attached")  # wait_for_function needs eval, which the app's own rules refuse
        page.evaluate("document.fonts.ready")
        if before:
            before(page, seeds)
        page.wait_for_timeout(400)
        shot = page.screenshot(full_page=True, animations="disabled")
        ctx.close()
        if page.errors:
            raise RuntimeError("; ".join(page.errors))
        return shot

    def panel(self, name: str, width: str, when: datetime) -> bytes:
        ctx, page = self._page(width, when, {}, "both")
        address, before = PANELS[name]
        valley = Valley(page, self.base, copy.deepcopy(PANEL_DOCS))
        valley.open(address)
        page.wait_for_timeout(300)
        # the ground and the note that follows the clinic move with the clock, and are looked at elsewhere
        page.add_style_tag(content="canvas, [data-notices] { visibility: hidden !important }")
        if before:
            before(page)
        page.mouse.move(2, 2)
        page.wait_for_timeout(400)
        shot = page.screenshot(animations="disabled")
        ctx.close()
        if page.errors:
            raise RuntimeError("; ".join(page.errors))
        return shot

    def valley(self, when: datetime, looks: list[str]) -> tuple[str, dict[bool, list[str]], dict[str, bytes]]:
        ctx, page = self._page("desktop", when, {}, "both")

        def serve(route):
            reply = route.fetch()
            html = reply.text()
            live = self.recorded.setdefault("landfall", LIVE.search(html)[0])
            html = LIVE.sub(lambda _: live, html, count=1)
            head, found, tail = html.rpartition(FRAME)
            route.fulfill(response=reply, body=head + HOOK + tail if found else html)

        page.add_init_script("window.holdFirstFrame = true;")  # since 0.33 the page leaves its frame loop off when asked
        ctx.route(self.base + "landfall", serve)
        page.goto(self.base + "landfall")
        try:
            page.wait_for_function("window.__ready || window.valleyForTests", timeout=60_000)
        except Exception as e:
            raise RuntimeError("; ".join(page.errors) or "The valley didn't finish loading") from e
        if not page.evaluate("!!window.__ready"):
            page.evaluate(f"const {{ THREE, scene, renderer, setLook, frame }} = window.valleyForTests;\n{HOOK}")
        print_ = {across: page.evaluate("(across) => __print(across)", across) for across in (False, True)}
        pictures = {look: base64.b64decode(page.evaluate("(l) => __picture(l)", look).split(",")[1]) for look in looks}
        version = page.evaluate("__three")
        ctx.close()
        if page.errors:
            raise RuntimeError("; ".join(page.errors))
        return version, print_, pictures


def nearly(a: str, b: str, slack: float = 0.05) -> bool:
    """Whether two lines of the fingerprint say the same, with each number at most `slack` apart."""
    def same(x: str, y: str) -> bool:
        try:
            return x == y or abs(float(x) - float(y)) <= slack
        except ValueError:
            return False
    a, b = a.split(), b.split()
    return len(a) == len(b) and all(map(same, a, b))


def _check_one(job) -> list[str]:
    """Compare one view, or the valley at one hour. Runs in its own process, with its own browser."""
    kind, name, width, when, seeds, old, new, out = job
    out, problems, recorded = Path(out), [], {}

    def pictures(label: str, a: bytes, b: bytes, **allowed) -> None:
        if found := differs(a, b, **allowed):
            (out / f"{label}-old.png").write_bytes(a)
            (out / f"{label}-new.png").write_bytes(b)
            problems.append(f"{label}: {found}")

    label = f"{name}-{width}"
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--enable-unsafe-swiftshader"])
        try:
            copies = [Copy(browser, base, recorded, old) for base in (old, new)]
            if kind == "view":
                pictures(label, *(c.view(name, width, when, seeds) for c in copies))
            elif kind == "panel":
                pictures(label, *(c.panel(name, width, when) for c in copies))
            else:
                (three_a, print_a, a), (three_b, print_b, b) = (c.valley(when, width) for c in copies)
                label = name
                across = three_a != three_b  # another version of three.js builds the same shape with slightly different numbers
                print_a, print_b = print_a[across], print_b[across]
                changed = [(x, y) for x, y in zip(print_a, print_b) if not (nearly(x, y) if across else x == y)]
                if len(print_a) != len(print_b):
                    problems.append(f"{name}: {len(print_a)} objects became {len(print_b)}")
                if changed:
                    problems.append(f"{name}: {len(changed)} objects changed, first {changed[0][0]} became {changed[0][1]}")
                for look in a:
                    pictures(f"{name}-{look}", a[look], b[look], **({"shades": 16, "share": 0.01} if across else {}))
        except Exception as e:  # a page that won't load must never count as the same
            problems.append(f"{label}: {str(e).splitlines()[0]}")
        finally:
            browser.close()
    return problems


def compare(old_dir: Path, new_dir: Path, out: Path, only: set[str] | None = None, workers: int = 3,
            looks: list[tuple[str, int]] | None = None, panels: bool = True) -> list[str]:
    """looks: which (look, hour) pictures of the valley to draw, all eight by default; every object's shape is
    compared whatever is drawn. panels: whether asking for the valley also draws its panels."""
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp, run_stand_in_ha() as ha:
        servers = []
        try:
            for name, folder in (("old", old_dir), ("new", new_dir)):
                data = Path(tmp) / name
                data.mkdir()
                servers.append(start_server(Path(folder).resolve() / "stimworld", data, ha))
            (old, _), (new, _) = servers
            seeds = seed(old["base"], old["db"])
            when = datetime.fromisoformat(api(old["base"], "GET", "state")["now"])
            jobs = [("view", v, w, when, seeds) for v in VIEWS for w in WIDTHS if not only or v in only]
            jobs += [("panel", v, w, when, seeds) for v in PANELS for w in WIDTHS
                     if not only or v in only or ("valley" in only and panels)]
            if not only or "valley" in only:
                day = when.astimezone(ZoneInfo(HA_TZ))
                drawn = looks or VALLEY
                for hour in sorted({h for _, h in drawn}):  # first, because they take longest
                    jobs.insert(0, ("valley", f"valley-{hour}h", [k for k, h in drawn if h == hour],
                                    day.replace(hour=hour, minute=0, second=0), seeds))
            with ProcessPoolExecutor(workers, get_context("spawn")) as pool:
                found = pool.map(_check_one, [(*j, old["base"], new["base"], str(out)) for j in jobs])
                return [p for problems in found for p in problems]
        finally:
            for _, proc in servers:
                proc.terminate()
                proc.wait(10)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("old", type=Path)
    ap.add_argument("new", type=Path)
    ap.add_argument("--out", type=Path, default=Path(__file__).parent / "differences")
    ap.add_argument("--only", nargs="+", metavar="VIEW", choices=[*VIEWS, *PANELS, "valley"],
                    help=f"just these: {', '.join([*VIEWS, *PANELS])}, or valley for all of the valley")
    args = ap.parse_args()
    problems = compare(args.old, args.new, args.out, set(args.only or ()))
    print("\n".join(problems) or (f"These match: {', '.join(args.only)}." if args.only
                                  else "Everything matches: every view, the valley's 3D scene and its pictures."))
    return 3 if problems else 0  # not 1, which is what a crash gives


if __name__ == "__main__":
    sys.exit(main())
