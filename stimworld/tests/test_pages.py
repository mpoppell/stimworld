"""The pages made by the React build: Stimworld itself and the component gallery."""
import re

import pytest

import app.main as main


@pytest.fixture
def static(tmp_path, monkeypatch):
    """An empty static folder: nothing has been built."""
    monkeypatch.setattr(main, "STATIC_DIR", tmp_path)
    return tmp_path


@pytest.mark.parametrize("address, file", [("/", "index.html"), ("/gallery", "gallery.html")])
def test_files_are_found_under_home_assistants_long_address(static, client, address, file):
    (static / "dist").mkdir()
    (static / "dist" / file).write_text(
        '<script>early()</script><link rel="stylesheet" href="./assets/g.css"><script type="module" src="./assets/g.js"></script>')
    got = client.get(address)
    assert got.status_code == 200
    assert 'href="static/dist/assets/g.css"' in got.text and 'src="static/dist/assets/g.js"' in got.text
    assert got.headers["cache-control"] == "no-cache"
    # the small script that picks light or dark is allowed by its own one-time code
    nonce = re.search(r'<script nonce="([^"]+)">early', got.text)[1]
    assert f"'nonce-{nonce}'" in got.headers["content-security-policy"]


@pytest.mark.parametrize("address", ["/", "/gallery"])
def test_says_when_the_screens_have_not_been_built(static, client, address):
    got = client.get(address)
    assert got.status_code == 503
    assert "hasn't been built" in got.text and "npm run build" in got.text
