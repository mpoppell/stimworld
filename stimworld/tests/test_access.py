"""Who can get in, and what every response carries. Step 3 (account levels) adds rows to DOORS."""
import re

import pytest
from fastapi.testclient import TestClient

from app.companion import integration_token

INGRESS = ("172.30.32.2", 50000)
OUTSIDE = ("192.168.1.50", 1234)
SUPERVISOR = ("172.30.32.1", 1234)

# (who, method, path, client, needs_key, expected status)
DOORS = [
    ("someone on the network", "GET", "/api/state", OUTSIDE, False, 403),
    ("someone on the network", "GET", "/", OUTSIDE, False, 403),
    ("someone on the network", "GET", "/landfall", OUTSIDE, False, 403),
    ("the integration without its key", "GET", "/api/integration/overview", SUPERVISOR, False, 401),
    ("the integration with its key", "GET", "/api/integration/overview", SUPERVISOR, True, 200),
    ("Home Assistant ingress", "GET", "/api/state", INGRESS, False, 200),
    ("someone on the network", "GET", "/api/connect/search?from=task:1", OUTSIDE, False, 403),
    ("someone on the network", "GET", "/api/outline/task/1", OUTSIDE, False, 403),
    # Connections: every read goes through Connections.for_end/outline/search; step 3 adds account rows here.
]


@pytest.mark.parametrize("who, method, path, client, needs_key, expected", DOORS, ids=[f"{d[0]} {d[2]}" for d in DOORS])
def test_door(app, tmp_path, who, method, path, client, needs_key, expected):
    headers = {"Authorization": f"Bearer {integration_token(tmp_path)}"} if needs_key else {}
    assert TestClient(app, client=client).request(method, path, headers=headers).status_code == expected


def _csp(r) -> str:
    return r.headers.get("content-security-policy", "")


@pytest.mark.parametrize("path", ["/", "/api/state", "/static/theme.css", "/landfall"])
def test_headers_on_every_response(client, path):
    r = client.get(path)
    assert r.status_code == 200
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.headers["referrer-policy"] == "no-referrer"
    for part in ("default-src 'self'", "frame-ancestors 'self'", "object-src 'none'", "frame-src 'self'",
                 "base-uri 'none'", "connect-src 'self'", "img-src 'self' data: blob:"):
        assert part in _csp(r), part


def test_refusals_carry_the_headers_too(app):
    r = TestClient(app, client=OUTSIDE).get("/")
    assert r.status_code == 403 and r.headers["x-content-type-options"] == "nosniff"


@pytest.mark.parametrize("path", ["/", "/landfall"])
def test_page_nonce_matches_its_scripts_and_changes(client, path):
    first, second = client.get(path), client.get(path)
    nonces = [re.search(r"'nonce-([^']+)'", _csp(r)).group(1) for r in (first, second)]
    assert nonces[0] != nonces[1]
    inline = re.findall(r"<script(?![^>]*\bsrc=)([^>]*)>", first.text)
    assert inline and all(f'nonce="{nonces[0]}"' in attrs for attrs in inline)
    assert "'unsafe-inline'" not in _csp(first).split("script-src")[1].split(";")[0]


def test_landfall_allows_google_fonts_only_there(client):
    assert "fonts.googleapis.com" in _csp(client.get("/landfall"))
    assert "fonts.gstatic.com" in _csp(client.get("/landfall"))
    assert "fonts.g" not in _csp(client.get("/"))


def test_integration_flow_with_key(app, tmp_path):
    outside = TestClient(app, client=("172.30.32.1", 1234))
    key = {"Authorization": f"Bearer {integration_token(tmp_path)}"}
    o = outside.get("/api/integration/overview", headers=key).json()
    assert set(o["lists"]) == {"home", "work"}
    o = outside.post("/api/integration/add", headers=key,
                     json={"title": "Order toner", "context": "work"}).json()
    assert o["item"]["contexts"] == ["work"]
    assert any(i["title"] == "Order toner" for i in o["lists"]["work"]["items"])
    o = outside.post("/api/integration/timer", headers=key, json={"action": "start", "item": "toner"}).json()
    assert o["timer"]["item_title"] == "Order toner"
    o = outside.post("/api/integration/item", headers=key, json={"id": o["timer"]["item_id"], "action": "complete"}).json()
    assert o["lists"]["work"]["done_today"] == 1
    o = outside.post("/api/integration/context", headers=key, json={"context": "home"}).json()
    assert o["context"]["context"] == "home"
