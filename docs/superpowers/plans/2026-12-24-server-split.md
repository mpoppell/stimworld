# Server split Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Split `work.py`, `asana_sync.py`, `engine.py`, `register.py` and `api.py` into packages of small files, with no change in behaviour.

**Architecture:** Each file becomes a package of the same name. Methods move into part classes by job; `__init__.py` rebuilds the class from its parts and re-exports every name the old module had. `api.py`'s `build_router` calls one `add(r, engine, fresh)` per route group.

**Tech Stack:** Python 3.13, FastAPI, pytest.

**Spec:** `docs/superpowers/specs/2026-12-24-server-split-design.md`

## Global Constraints

- No behaviour change. No existing test is edited.
- Every file in `stimworld/app` under 20 × 1024 bytes; aim under 12 × 1024.
- Every file in the five packages starts with a docstring whose first line is `Name (package)`, then a `For:` line and a `Remember:` line.
- Relative imports gain one level (`.db` → `..db`).
- `tests/test_gmail_bridge.py` patches `app.engine.GmailBridge`, so `Engine.choose_gmail` stays in `engine/__init__.py`.

## Review Focus

- A name some module imported from the old file that the package no longer offers (import error at start-up only, not in tests that don't touch it): check every `from .X import` and `from app.X import` across `stimworld/`, `integration/` and `integration_tests/`.
- A method that calls a module-level helper now in another file (NameError only when that path runs): the split tool imports every free name each method uses.
- Two parts defining the same method name (the earlier base silently wins): the split tool refuses duplicates.
- Class-level attributes or decorators lost in the move.
- The Docker image copies `app/` whole, so new folders ship; check the built image starts.

---

### Task 1: The size and note check

**Files:** Create `stimworld/tests/test_server_files.py`

- [ ] Write `test_every_server_file_is_under_20_kb` (walks `app/**/*.py`, asserts size < 20480, listing offenders) and `test_split_files_start_with_their_note` (for each file under `app/{work,asana_sync,engine,register,api}/`, the module docstring's first line matches `^\S.* \((work|asana_sync|engine|register|api)\)$` and the docstring has lines starting `For: ` and `Remember: `).
- [ ] Run `python -m pytest -q tests/test_server_files.py`. Expected: the size test FAILS naming the five files; the note test fails because the folders don't exist (it asserts each folder exists).

### Task 2–6: Split work, asana_sync, engine, register, api

One task per file, in that order (later files import earlier ones). For each:

- [ ] Run the split tool with that file's mapping (methods → part file, helpers → helper file, notes).
- [ ] Delete the old `.py`; the package replaces it.
- [ ] Run `python -m pytest -q`. Expected: 236 passed plus Task 1's tests passing for the packages done so far.
- [ ] Commit.

### Task 7: Docs, version and the full check

- [ ] README "Where things are": the five packages and their parts. AGENTS.md: server files follow the size rule and start with their note.
- [ ] Version 0.34.0 in `config.yaml`, `app/__init__.py`, CHANGELOG.
- [ ] Run `python -m pytest -q` (all pass), the integration tests, `npm run build`, and start the server once (`python -m app.main` with a temp data folder) to see it serve `/api/state`.
- [ ] Commit, push, open the pull request.
