"""Starts Stimworld in dev mode with sample data, and opens it in Chromium at phone or desktop width."""
from __future__ import annotations

import json
import os
import re
import socket
import sqlite3
import subprocess
import sys
import threading
import time
import urllib.request
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest
from playwright.sync_api import Page, sync_playwright

APP_DIR = Path(__file__).resolve().parent.parent / "stimworld"
SHOTS = Path(__file__).resolve().parent / "screenshots"
# The browser keeps Home Assistant's time zone (the stand-in says Melbourne), as a real one in the house does:
# Stimworld counts "today" in Home Assistant's zone and shows times in the browser's.
HA_TZ = "Australia/Melbourne"
WIDTHS = {"phone": {"viewport": {"width": 390, "height": 844}, "is_mobile": True, "has_touch": True, "timezone_id": HA_TZ},
          "desktop": {"viewport": {"width": 1280, "height": 800}, "timezone_id": HA_TZ}}
NULLISH = re.compile(r"\b(null|undefined|NaN)\b")


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def api(base: str, method: str, path: str, body: dict | None = None, headers: dict | None = None) -> dict:
    """headers: a Home Assistant account's, as ingress sends them; without them it's the local Dev account (Everything)."""
    req = urllib.request.Request(base + "api/" + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **(headers or {})})
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read() or b"{}")


def eventually(check, timeout: float = 8.0, what: str = "it"):
    """Ask again until check() gives something truthy, instead of guessing how long to wait."""
    end = time.monotonic() + timeout
    while True:
        result = check()
        if result:
            return result
        if time.monotonic() > end:
            raise AssertionError(f"Waited {timeout}s for {what}")
        time.sleep(0.2)


def open_panel(page: Page, item_id: int) -> None:
    """Open a task's panel once the page itself has the task (the server can be a moment ahead)."""
    eventually(lambda: page.evaluate(f"!!S && S.items.some(i => i.id === {int(item_id)})"), what="the page to have the task")
    page.evaluate(f"openPanel({int(item_id)})")


def seed(base: str, db: Path) -> dict:
    """Something of everything the views draw: links, a subtask, a dependency, places and things, an Asana
    task, Home Assistant list items and a meeting. Both sides show, so it doesn't matter what time it is."""
    api(base, "POST", "context", {"context": "both"})
    a = api(base, "POST", "items", {"title": "Paint the fence", "link": "https://example.com/paint",
                                    "context": "home"})["item"]
    api(base, "POST", "quick-add", {"text": "Buy primer > Paint the fence", "context": "home"})
    b = api(base, "POST", "items", {"title": "Hang the gate", "context": "home"})["item"]
    api(base, "POST", "links", {"kind": "dependency", "item": b["id"], "target": a["id"]})
    api(base, "POST", "quick-add", {"text": "Write the report today", "context": "work"})
    asana = api(base, "POST", "items", {"title": "Fix checkout bug", "context": "work"})["item"]
    home = api(base, "POST", "things", {"kind": "home", "name": "Unit 1"})["thing"]
    room = api(base, "POST", "things", {"kind": "room", "name": "Garage", "parent_id": home["id"]})["thing"]
    drill = api(base, "POST", "things", {"name": "Drill", "parent_id": room["id"],
                                         "details": {"link": "https://example.com/drill", "brand": "Ozito"}})["thing"]
    api(base, "POST", "things", {"name": "Ladder", "parent_id": room["id"]})
    with sqlite3.connect(db) as con:  # as if it came in from Asana, with an empty notes field
        con.execute("UPDATE items SET source = 'asana', source_id = '1200000000000001', extra = ? WHERE id = ?",
                    (json.dumps({"notes": [{"name": "Notes / Next Steps", "text": ""}], "status": "In progress"}),
                     asana["id"]))
    shopping = api(base, "POST", "quick-add", {"text": "Light bulbs today", "context": "home"})["item"]
    dose = api(base, "POST", "quick-add", {"text": "Evening dose today", "context": "home"})["item"]
    with sqlite3.connect(db) as con:  # as if they came in from Home Assistant to-do lists
        con.execute("UPDATE items SET source = 'ha_todo', source_id = 'uid-bulbs', extra = ? WHERE id = ?",
                    (json.dumps({"todo_entity": "todo.shopping_list"}), shopping["id"]))
        con.execute("UPDATE items SET source = 'ha_todo', source_id = 'uid-dose', extra = ?, description = ? WHERE id = ?",
                    (json.dumps({"todo_entity": "todo.health"}),
                     "From Wellbeing.\nOpen in Wellbeing: /hassio/ingress/wellbeing_panel", dose["id"]))
    return {"fence": a, "gate": b, "asana": asana, "drill": drill, "list_item": shopping, "dose": dose}


def check_built(app_dir: Path) -> None:
    """Stops when the screens in app/static/dist are older than their code, or these tests would check the old ones."""
    web, built = app_dir / "web", app_dir / "app/static/dist/index.html"
    if not (web / "index.html").exists():
        return  # from before the screens had a build
    code = [*web.glob("*.*"), *(web / "src").rglob("*.*"), *(app_dir / "app/static").glob("*.*")]
    if not built.exists() or built.stat().st_mtime < max(f.stat().st_mtime for f in code):
        raise RuntimeError(f"The screens in {app_dir} aren't built, or have changed since. Run npm run build in {web}.")


def start_server(app_dir: Path, data: Path, ha_url: str) -> tuple[dict, subprocess.Popen]:
    """Start the Stimworld in app_dir with an empty database in data, and wait until it answers."""
    check_built(app_dir)
    port = _free_port()
    env = {**os.environ, "STIMWORLD_DEV": "1", "STIMWORLD_DATA_DIR": str(data), "STIMWORLD_PORT": str(port),
           "STIMWORLD_HA_CONFIG": str(data / "ha"), "STIMWORLD_HA_API_URL": ha_url,
           "SUPERVISOR_TOKEN": "browser-checks", "STIMWORLD_PANEL_PATH": "/stimworld"}
    log = open(data / "server.log", "w")
    proc = subprocess.Popen([sys.executable, "-m", "app.main"], cwd=app_dir, env=env, stdout=log, stderr=subprocess.STDOUT)
    base = f"http://127.0.0.1:{port}/"
    for _ in range(100):
        try:
            api(base, "GET", "state")
            break
        except OSError:
            if proc.poll() is not None:
                raise RuntimeError((data / "server.log").read_text())
            time.sleep(0.2)
    else:
        proc.kill()
        raise RuntimeError("Stimworld didn't start:\n" + (data / "server.log").read_text())
    return {"base": base, "db": data / "stimworld.db"}, proc


@pytest.fixture(scope="session")
def server(tmp_path_factory, stand_in_ha):
    server, proc = start_server(APP_DIR, tmp_path_factory.mktemp("data"), stand_in_ha)
    server["seed"] = seed(server["base"], server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.hookimpl(wrapper=True)
def pytest_runtest_makereport(item, call):
    report = yield
    if report.when == "call" and report.failed:
        item.failed = True
    return report


@pytest.fixture
def page_at(browser, request):
    """Opens pages. If the test fails, a picture of each and where things were go in screenshots/."""
    contexts = []

    def make(width: str, local_storage: dict | None = None, headers: dict | None = None) -> Page:
        ctx = browser.new_context(**WIDTHS[width], extra_http_headers=headers or {})
        if local_storage:
            ctx.add_init_script("".join(f"localStorage.setItem({json.dumps(k)}, {json.dumps(v)});"
                                        for k, v in local_storage.items()))
        contexts.append(ctx)
        # Google Fonts (Landfall's lettering) is blocked, so the checks never wait on the internet
        ctx.route(re.compile(r"https://fonts\.(googleapis|gstatic)\.com/.*"), lambda route: route.abort())
        page = ctx.new_page()
        page.width_name = width
        page.errors = []
        page.on("pageerror", lambda e: page.errors.append(f"page error: {e}"))
        page.on("console", lambda m: m.type == "error" and not _ignored(m) and page.errors.append(f"console: {m.text}"))
        return page

    yield make
    for n, ctx in enumerate(contexts):
        if getattr(request.node, "failed", False) and ctx.pages:
            _keep_evidence(ctx.pages[0], f"failed-{request.node.name}-{n}")
        ctx.close()


def _keep_evidence(page: Page, name: str) -> None:
    SHOTS.mkdir(exist_ok=True)
    try:
        page.screenshot(path=str(SHOTS / f"{name}.png"))
        print(name, page.evaluate("""() => { const v = visualViewport, d = document.documentElement;
            return { url: location.href, window: [innerWidth, innerHeight], page: [d.scrollWidth, d.scrollHeight], scrolled: [scrollX, scrollY], seen: [v.width, v.height, v.offsetLeft, v.offsetTop, v.scale] }; }"""))
    except Exception as err:  # the page may be gone, and that mustn't hide why the test failed
        print(name, "couldn't be kept:", err)


def _ignored(message) -> bool:
    """The floor map lives in Home Assistant's /local/ folder, which dev mode doesn't have, and
    Google Fonts is blocked on purpose (see page_at)."""
    url = (message.location or {}).get("url", "")
    return "Failed to load resource" in message.text and (
        "/local/" in url or "fonts.googleapis.com" in url or "fonts.gstatic.com" in url)


class StandInHA(BaseHTTPRequestHandler):
    """Just enough of Home Assistant's REST API for the views: a calendar with a meeting happening now."""

    def log_message(self, *args) -> None:
        pass

    def _send(self, body, status: int = 200) -> None:
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        path = self.path.split("?")[0]
        if path == "/api/config":
            return self._send({"time_zone": HA_TZ, "location_name": "Home"})
        if path == "/api/states":
            return self._send([])
        if path == "/api/calendars/calendar.wrk":
            now = datetime.now(timezone.utc)
            weekly = [{"summary": "Team stand-up", "uid": "weekly-standup", "recurrence_id": f"r{n}",
                       "start": {"dateTime": (now + timedelta(days=n, hours=2)).replace(minute=0, second=0, microsecond=0).isoformat()},
                       "end": {"dateTime": (now + timedelta(days=n, hours=2)).replace(minute=15, second=0, microsecond=0).isoformat()},
                       "location": "", "description": ""} for n in (1, 7)]
            return self._send(weekly + [{
                "summary": "Stand-up with Priya", "uid": "standup-1",
                "start": {"dateTime": (now - timedelta(minutes=10)).isoformat()},
                "end": {"dateTime": (now + timedelta(minutes=50)).isoformat()},
                "location": "https://meet.google.com/abc-defg-hij", "description": ""}])
        if path.startswith("/api/calendars/"):
            return self._send([])
        return self._send({"message": "Not found"}, 404)

    def do_POST(self) -> None:
        self.rfile.read(int(self.headers.get("Content-Length") or 0))
        return self._send({}, 404)


@contextmanager
def run_stand_in_ha():
    httpd = ThreadingHTTPServer(("127.0.0.1", 0), StandInHA)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{httpd.server_address[1]}/api"
    httpd.shutdown()


@pytest.fixture(scope="session")
def stand_in_ha():
    with run_stand_in_ha() as url:
        yield url


def settle(page: Page) -> None:
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(400)


def check_page(page: Page, name: str, text: bool = True, width: bool = True) -> None:
    """No script errors; no stray null, undefined or NaN on screen; nothing wider than the screen."""
    SHOTS.mkdir(exist_ok=True)
    page.screenshot(path=str(SHOTS / f"{page.width_name}-{name}.png"))
    assert page.errors == [], page.errors
    if text:
        stray = [line for line in page.evaluate("document.body.innerText").splitlines() if NULLISH.search(line)]
        assert stray == [], f"Stray text on {name}: {stray}"
    if width:
        over = page.evaluate("document.documentElement.scrollWidth") - page.viewport_size["width"]  # innerWidth grows with the page on a phone
        assert over <= 1, f"{name} is {over}px wider than the {page.width_name} screen"
