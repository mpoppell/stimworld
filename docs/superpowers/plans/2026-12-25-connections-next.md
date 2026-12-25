# Connections Next Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Medicines as connection ends, waiting that clears itself, Blueprint and adding tasks for Assigned accounts, and connecting on a phone.

**Architecture:** `connections.py` becomes a folder of small parts. A `medicine` end reads Health through the engine. Waiting is worked out from every dependency: a thing is open while on the wish list, a meeting until answered Ready. Assigned visibility gains one rule: tasks they add are seen through what they connect to.

**Tech Stack:** Stimworld (FastAPI, SQLite, React 19.3).

**Spec:** `docs/superpowers/specs/2026-12-25-connections-next-design.md`

## Global Constraints

- Medicine ends exist only for Everything accounts (search, outline, task lists, state); tests in `test_access_levels.py`.
- New Assigned routes go on `ASSIGNED` on purpose, each with an access-test row.
- Server files under 20 KB, with notes. Database changes only at the end of `db.py`.
- No change in behaviour from the split (the whole suite passes untouched).

## Review Focus

1. **A medicine removed from Health** while connected: its connections show nothing (no crash), and Connect never offers it. Test in Task 4.
2. **A task an Assigned account adds connected to a Health task:** the Health task stays hidden from everyone but Everything accounts. Test in Task 6.
3. **The meeting question answered twice** (phone and Today): one change, no error. Test in Task 3.
4. **A thing back on the wish list** after a task stopped waiting on it: the task waits again. Test in Task 2.
5. **Phone:** Connect search and the outline usable at 390 px with no sideways scrolling. Browser test in Task 7.

---

### Task 1: Split `connections.py` into `app/connections/`
Parts: kinds and labels, reading (rows, for_end, ends_info), writing (add, set, remove, drop_end, tick), to get, search, outline. `__init__.py` puts the class together. No test changes.

### Task 2: Waiting on a thing clears itself
`links.open_blockers` counts a thing dependency as open while the thing's status is `wishlist`; `_release_if_free` no longer stops at things. Things' status changes call `links.after_thing_changed(thing_id)` (release or wait again). Ticking a thing on a To get list sets it `owned`. Tests: `tests/test_waiting.py`.

### Task 3: Waiting on a meeting asks when it ends
A dependency on a meeting gets field `met` (migration). Each tick: dependencies on a meeting whose occurrence ended after the dependency was made, not met and not yet asked for that occurrence, are asked once: a phone notification with actions `STIMWORLD_MET_READY_<id>` / `STIMWORLD_MET_WAIT_<id>`, and `state.asks` for Today's card. Ready sets `met` and releases; Still waiting records the occurrence. Routes `POST /api/connections/<id>/met {ready: bool}` (Everything, and Assigned for their own tasks). Today shows the ask card.

### Task 4: Medicines as ends
`END_KINDS` gains `medicine`; ends resolve through `engine.health()`; ALLOWED: connected (any), dependency b, get b. Search includes medicines for Everything only; Viewer removes medicine ends and connections for others. Health tasks connect to their medicine. Outline and task connection lists show medicines; tapping opens the Health medicine sheet.

### Task 5: Blueprint for Assigned accounts, read-only
`Viewer.filter_state` keeps things touched by visible tasks plus their parents; pages include Blueprint; thing sheet read-only (`ThingSheet readOnly`). Routes for reading things on `ASSIGNED`.

### Task 6: Assigned accounts add tasks
`POST /api/items`, `/api/quick-add` and connect routes on `ASSIGNED` (connect only between ends they see). New tasks get `assigned` to the creator and `items.shared_by_connections = 1` (migration). `Viewer`: such tasks are visible to anyone who sees a directly connected end. Health ends never leak.

### Task 7: On a phone
Connect: full-screen dialog on phones, larger rows. Outline: big rows, back button instead of breadcrumbs. To get: full-width rows, large ticks. Browser tests at phone size; pictures to Pops.

### Task 8: Release 0.42.0
All checks, full browser run, PR, merge, release, install.
