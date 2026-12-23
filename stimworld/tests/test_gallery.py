"""The component gallery page: served from the React build, and clear about it when there isn't one."""
import pytest

import app.main as main


@pytest.fixture
def static(tmp_path, monkeypatch):
    """The app's static folder, with nothing built in it."""
    for name in ("index.html", "app.js"):
        (tmp_path / name).write_text((main.STATIC_DIR / name).read_text())
    monkeypatch.setattr(main, "STATIC_DIR", tmp_path)
    return tmp_path


def test_gallery_files_are_found_under_home_assistants_long_address(static, client):
    (static / "dist").mkdir()
    (static / "dist/gallery.html").write_text(
        '<link rel="stylesheet" href="./assets/g.css"><script type="module" src="./assets/g.js"></script>')
    got = client.get("/gallery")
    assert got.status_code == 200
    assert 'href="static/dist/assets/g.css"' in got.text and 'src="static/dist/assets/g.js"' in got.text
    assert got.headers["cache-control"] == "no-cache"
    assert "'unsafe-eval'" not in got.headers["content-security-policy"]


def test_gallery_says_when_it_has_not_been_built(static, client):
    got = client.get("/gallery")
    assert got.status_code == 404
    assert "The gallery hasn't been built" in got.text
