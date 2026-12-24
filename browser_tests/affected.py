"""Which browser checks a change needs.

    python affected.py BASE      prints the test files to run for the changes since BASE (a git ref),
                                 one per line, or "all", or nothing when no screen can have changed.

It follows the component map (docs/COMPONENTS.md): a changed component brings the checks of everything
that uses it, all the way up. Each test file says what it covers in COVERS (component names, or folders
such as "valley/"; a plain name is the app's, "valley:Today" the valley's); a file that says nothing always runs. When in doubt it chooses "all".
"""
from __future__ import annotations

import ast
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
WEB = "stimworld/web/src/"
ALWAYS = ["test_views.py"]  # the quick pass: every view on phone and desktop, checked for errors and stray text

LINE = re.compile(r"^- \*\*(?P<name>[^*]+)\*\* `(?P<path>[^`]+)`:.*?(?:Used by (?P<users>[^.]+)\.)?\s*$")


def read_map(text: str) -> dict[str, dict]:
    """path (without its ending) -> {name, area, users}"""
    out = {}
    for line in text.splitlines():
        m = LINE.match(line)
        if not m:
            continue
        path = re.sub(r"\.(tsx|ts)$", "", m["path"])
        users = [u.strip() for u in (m["users"] or "").split(",") if u.strip()]
        out[path] = {"name": m["name"], "area": path.split("/")[0], "users": users}
    return out


def reached(start: str, parts: dict[str, dict]) -> set[str]:
    """The paths of start and of everything that uses it, however far up."""
    by_name: dict[tuple[str, str], list[str]] = {}
    for path, p in parts.items():
        by_name.setdefault((p["area"], p["name"]), []).append(path)
    seen, todo = {start}, [start]
    while todo:
        p = parts[todo.pop()]
        for user in p["users"]:
            found = by_name.get((p["area"], user)) or [x for (area, n), xs in by_name.items() if n == user for x in xs]
            for path in found:
                if path not in seen:
                    seen.add(path)
                    todo.append(path)
    return seen


def _covers(entry: str, paths: set[str], parts: dict[str, dict]) -> bool:
    if entry.endswith("/"):
        return any(p.startswith(entry) for p in paths)
    area, _, name = entry.rpartition(":")  # a plain name is the app's; "valley:Today" is the valley's
    return any(parts[p]["name"] == name and parts[p]["area"] == (area or "app") for p in paths)


def choose(changed: list[str], map_text: str, covers: dict[str, set[str] | None]) -> list[str] | str:
    parts = read_map(map_text)
    picked: set[str] = set()
    screens = False  # something a screen shows may have changed: the quick pass runs
    for f in changed:
        if f.endswith(".md") or f.startswith("docs/") or f in (".github/dependabot.yml",) \
                or f.startswith(("stimworld/tests/", "integration_tests/")) or f in ("stimworld/config.yaml",):
            continue
        if f.startswith("browser_tests/"):
            name = f.split("/", 1)[1]
            if re.fullmatch(r"test_[\w]+\.py", name):
                picked.add(name)
                continue
            users = {t for t, c in covers.items() if c and f in c}
            if users:
                picked |= users
                continue
            return "all"  # conftest.py, requirements, settings: they reach every check
        if f.startswith("stimworld/app/"):
            screens = True  # the server: its own tests run elsewhere; screens get the quick pass
            continue
        if f.startswith(WEB):
            rel = f[len(WEB):]
            if rel.startswith("gallery/") or rel.endswith(".gallery.tsx"):
                picked.add("test_gallery.py")
                continue
            path = re.sub(r"(\.module\.css|\.tsx|\.ts)$", "", rel)
            if path not in parts:
                return "all"  # styles, entry points, anything the map doesn't know
            screens = True
            paths = reached(path, parts)
            picked |= {t for t, c in covers.items() if c and any(_covers(e, paths, parts) for e in c)}
            continue
        return "all"  # the build, the workflow, packages, anything else
    if screens:
        picked |= set(ALWAYS) | {t for t, c in covers.items() if c is None}
    return sorted(picked)


def covers_of_files() -> dict[str, set[str] | None]:
    """Each test file's COVERS, read without running it."""
    out: dict[str, set[str] | None] = {}
    for f in sorted(HERE.glob("test_*.py")):
        value = None
        for node in ast.parse(f.read_text()).body:
            if isinstance(node, ast.Assign) and any(getattr(t, "id", "") == "COVERS" for t in node.targets):
                value = set(ast.literal_eval(node.value))
        out[f.name] = value
    return out


def main() -> int:
    base = sys.argv[1] if len(sys.argv) > 1 else "origin/master"
    changed = subprocess.run(["git", "diff", "--name-only", f"{base}...HEAD"], cwd=ROOT, check=True,
                             capture_output=True, text=True).stdout.split()
    got = choose(changed, (ROOT / "docs/COMPONENTS.md").read_text(), covers_of_files())
    print(got if got == "all" else "\n".join(got))
    return 0


if __name__ == "__main__":
    sys.exit(main())
