"""The before-and-after check itself: it must stay quiet when nothing changed, and speak up when something did."""
import io
import shutil
import subprocess
from pathlib import Path

import pytest
from PIL import Image

from compare import compare, differs, nearly

COVERS = {"browser_tests/compare.py", "browser_tests/valley.py"}  # what this file checks, for affected.py

ROOT = Path(__file__).resolve().parent.parent


@pytest.fixture
def changed(tmp_path):
    """A copy of the project with some text changed: changed((file, old, new), ...)."""
    def make(*edits: tuple[str, str, str], build: bool = True) -> Path:
        copy = tmp_path / "copy"
        shutil.copytree(ROOT / "stimworld", copy / "stimworld", ignore=shutil.ignore_patterns("node_modules", "__pycache__"))
        for path, old, new in edits:
            file = copy / "stimworld" / path
            text = file.read_text()
            assert old in text
            file.write_text(text.replace(old, new, 1))
        (copy / "stimworld/web/node_modules").symlink_to(ROOT / "stimworld/web/node_modules")
        if build:
            subprocess.run(["npm", "run", "build"], cwd=copy / "stimworld/web", check=True, capture_output=True)
        return copy
    return make


def test_same_code_matches(tmp_path):
    assert compare(ROOT, ROOT, tmp_path / "out", only={"today", "planner"}) == []


def test_changed_style_is_found(changed, tmp_path):
    copy = changed(("web/src/styles/base.css", "background: var(--md-sys-color-surface);", "background: var(--md-sys-color-tertiary);"))
    found = compare(ROOT, copy, tmp_path / "out", only={"wall"})
    assert len(found) == 2 and all(p.startswith("wall-") and "changed" in p for p in found), found
    assert (tmp_path / "out/wall-desktop-new.png").exists()


def test_broken_page_is_found(changed, tmp_path):
    copy = changed(("web/src/app/state/start.ts", "function start(): void {", "function start(): void { throw new Error('broken on purpose');"))
    found = compare(ROOT, copy, tmp_path / "out", only={"streams"})
    assert len(found) == 2, found


def test_an_address_only_the_new_code_has_still_works(changed, tmp_path):
    copy = changed(("app/main.py", '    @app.get("/gallery"', '    @app.get("/api/hello")\n    def hello() -> dict:\n        return {}\n\n    @app.get("/gallery"'),
                   ("web/src/app/state/start.ts", "function start(): void {", "function start(): void { fetch('api/hello').then((r) => { if (!r.ok) throw new Error('no hello'); });"))
    assert compare(ROOT, copy, tmp_path / "out", only={"wall"}) == []


def test_small_changes_in_the_valley_are_found(changed, tmp_path):
    valley = "web/src/valley/"
    copy = changed(
        (valley + "organisms/station.ts", "box(240, 2, 6, PAL.gold, 0, 12.5, -24)", "box(240, 2, 6, PAL.gold, 0, 12.6, -24)"),  # one part, 0.1 higher
        (valley + "organisms/house/glass.ts", "m.transparent = true; m.opacity = 0.8;", "m.transparent = true; m.opacity = 0.81;"),  # six panes of glass, slightly less clear
        (valley + "land/merged.ts", "const v = 0.94 + hash(i, 33) * 0.14; s.makeScale(v, 1, 1);", "const v = 0.95 + hash(i, 33) * 0.14; s.makeScale(v, 1, 1);"),  # longer cars: all the bodies are one object, and so are the cabs
    )
    # every object's shape is compared whatever is drawn, so one look and no panels prove it, and quickly
    found = compare(ROOT, copy, tmp_path / "out", only={"valley"}, looks=[("diorama", 13)], panels=False)
    assert any("9 objects changed" in p for p in found), found
    assert not [p for p in found if "panel" in p or "storybook" in p or "22h" in p], found


def test_a_forgotten_build_is_an_error_not_a_match(changed, tmp_path):
    copy = changed(("web/src/app/state/start.ts", "function start(): void {", "function start(): void { document.body.remove();"), build=False)
    with pytest.raises(RuntimeError, match="npm run build"):
        compare(ROOT, copy, tmp_path / "out", only={"wall"})


def picture(colour) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", (4, 4), colour).save(out, "PNG")
    return out.getvalue()


def test_another_version_of_three_may_only_round_differently():
    assert nearly("0.4 | Mesh | size 1.02 -3", "0.4 | Mesh | size 1.03 -3")
    assert not nearly("0.4 | Mesh | size 1.02 -3", "0.4 | Mesh | size 1.12 -3")
    assert not nearly("0.4 | Mesh | shown", "0.4 | Mesh | hidden")
    assert not nearly("0.4 | Mesh", "0.4 | Mesh | copies 3")


def test_drawing_noise_is_ignored_but_a_new_colour_is_not():
    # the same page drawn twice can round a pixel one shade up or down
    assert differs(picture((120, 130, 140)), picture((121, 130, 139))) is None
    assert differs(picture((120, 130, 140)), picture((123, 130, 140)))
