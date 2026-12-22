"""Starts Stimworld in dev mode with sample data, and opens it in Chromium at phone or desktop width."""
from __future__ import annotations

import json
import os
import re
import socket
import sqlite3
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

import pytest
from playwright.sync_api import Page, sync_playwright

APP_DIR = Path(__file__).resolve().parent.parent / "stimworld"
SHOTS = Path(__file__).resolve().parent / "screenshots"
WIDTHS = {"phone": {"viewport": {"width": 390, "height": 844}, "is_mobile": True, "has_touch": True},
          "desktop": {"viewport": {"width": 1280, "height": 800}}}
NULLISH = re.compile(r"\b(null|undefined|NaN)\b")


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def api(base: str, method: str, path: str, body: dict | None = None) -> dict:
    req = urllib.request.Request(base + "api/" + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read() or b"{}")


def seed(base: str, db: Path) -> dict:
    """Something of everything the views draw: links, a subtask, a dependency, places and things, an Asana task."""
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
    return {"fence": a, "gate": b, "asana": asana, "drill": drill}


@pytest.fixture(scope="session")
def server(tmp_path_factory):
    data = tmp_path_factory.mktemp("data")
    port = _free_port()
    env = {**os.environ, "STIMWORLD_DEV": "1", "STIMWORLD_DATA_DIR": str(data), "STIMWORLD_PORT": str(port),
           "STIMWORLD_HA_CONFIG": str(data / "ha")}
    log = open(data / "server.log", "w")
    proc = subprocess.Popen([sys.executable, "-m", "app.main"], cwd=APP_DIR, env=env, stdout=log, stderr=subprocess.STDOUT)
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
    server = {"base": base, "db": data / "stimworld.db"}
    server["seed"] = seed(base, server["db"])
    yield server
    proc.terminate()
    proc.wait(10)


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture
def page_at(browser):
    contexts = []

    def make(width: str, local_storage: dict | None = None) -> Page:
        ctx = browser.new_context(**WIDTHS[width])
        if local_storage:
            ctx.add_init_script("".join(f"localStorage.setItem({json.dumps(k)}, {json.dumps(v)});"
                                        for k, v in local_storage.items()))
        contexts.append(ctx)
        page = ctx.new_page()
        page.width_name = width
        page.errors = []
        page.on("pageerror", lambda e: page.errors.append(f"page error: {e}"))
        page.on("console", lambda m: m.type == "error" and not _ignored(m) and page.errors.append(f"console: {m.text}"))
        return page

    yield make
    for ctx in contexts:
        ctx.close()


def _ignored(message) -> bool:
    """The floor map lives in Home Assistant's /local/ folder, which dev mode doesn't have."""
    url = (message.location or {}).get("url", "")
    return "Failed to load resource" in message.text and "/local/" in url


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
        over = page.evaluate("document.documentElement.scrollWidth - innerWidth")
        assert over <= 1, f"{name} is {over}px wider than the {page.width_name} screen"
