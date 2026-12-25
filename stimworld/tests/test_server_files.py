"""The server's files stay small enough to read whole, and the split ones say what they're for."""

from __future__ import annotations

import ast
import re
from pathlib import Path

APP = Path(__file__).resolve().parent.parent / "app"
LIMIT = 20 * 1024
SPLIT = ("work", "asana_sync", "engine", "register", "api", "access", "health", "connections")


def test_every_server_file_is_under_20_kb():
    big = [f"{p.relative_to(APP)} ({p.stat().st_size // 1024} KB)" for p in sorted(APP.rglob("*.py"))
           if p.stat().st_size >= LIMIT]
    assert not big, "Over 20 KB: " + ", ".join(big)


def test_split_files_start_with_their_note():
    wrong = []
    for name in SPLIT:
        folder = APP / name
        assert folder.is_dir(), f"app/{name} should be a folder"
        for p in sorted(folder.glob("*.py")):
            note = ast.get_docstring(ast.parse(p.read_text())) or ""
            lines = note.splitlines()
            if not (lines and re.match(rf"^\S.* \({name}\)$", lines[0])
                    and any(l.startswith("For: ") for l in lines)
                    and any(l.startswith("Remember: ") for l in lines)):
                wrong.append(str(p.relative_to(APP)))
    assert not wrong, "Missing or wrong note: " + ", ".join(wrong)
