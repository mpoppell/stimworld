# Access rules Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Each Home Assistant account sees and changes only what its level allows; Home Assistant's own entities carry nothing marked Health.

**Architecture:** A new package `stimworld/app/access/` (accounts, viewer, doors). Middleware works out the viewer once per request; the state is filtered through it; routes are checked against the level's allowed list.

**Spec:** `docs/superpowers/specs/2026-12-25-access-rules-design.md`

## Global Constraints

- Levels are exactly `everything`, `assigned`, `nothing`. New accounts start at `nothing`.
- Account headers are trusted only from ingress (172.30.32.2) or in dev mode.
- Migration 11 goes at the end of `db.py`.
- Every `access/` file starts with its note, `Name (access)`.
- Privacy tests run in CI (`stimworld/tests/test_access.py`).

## Review Focus

- A route an Assigned account can reach that isn't on its list (the gate must refuse by default).
- A Health item reaching an Assigned account through a connection, the outline, search or the valley.
- A Health item reaching Home Assistant through the overview, the Tasks list or to-do list sync.
- Undo by one account undoing another's action.
- Headers sent from outside ingress being believed.

---

### Task 1: Accounts and migration 11
`access/accounts.py` (`Accounts.seen(user_id, name) -> dict`, `level(user_id) -> str`, `set_level(user_id, level)`, `all() -> list`), tables `accounts`, `assigned(end_kind, end_id, user_id)`, and `health` columns on `items` and `things`. Tests `tests/test_accounts.py`: first account gets everything (or the presence person's), the rest nothing; bad level refused; last Everything account can't be lowered.

### Task 2: The viewer
`access/viewer.py` (`Viewer(level, user_id, name)`; `Viewer.shared()`; `visible(engine) -> (task_ids, thing_ids, touching_ids)`; `filter_state(state) -> dict`). Tests `tests/test_viewer.py`: assigned sees its tasks, one hop of connections, never an unassigned Health item; shared sees all but Health.

### Task 3: The gate and the API
Middleware sets `request.state.viewer`; `access/doors.py` lists Assigned's allowed routes and checks ids; `/api/accounts`, `/api/assign`; Health set through the item and thing PATCH; undo only for its own actions. Tests: rows in `tests/test_access.py` for each level and way in.

### Task 4: Home Assistant's shared view
Integration overview and the Tasks list use `Viewer.shared()`; to-do list sync skips Health tasks. Tests in `tests/test_access.py`.

### Task 5: Screens
`viewer` in the state; NoAccess page; Assigned accounts see Today, Week and the Blueprint only; `AccountsCard`, `AssignedTo` and a Health switch in TaskSheet and ThingSheet, each with a gallery. Browser check `browser_tests/test_access_screens.py`.

### Task 6: Docs and 0.35.0
README, AGENTS (privacy rows), CHANGELOG, version. Full checks.
