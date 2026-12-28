# Time blocks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Drag tasks onto times in Calendar Day and Week (release 1); then a server-run queue that asks at each block, times it with a pomodoro, and shifts the day (release 2).

**Architecture:** Release 1 reuses the planner's `DayTimeline` as an hours grid on Day and Week, and teaches the main drag (`state/drag.ts`) to drop on a time: a zone `time:<day>` whose element carries its first and last minute, so the drop's pointer height becomes a time. Release 2 adds an engine part that runs on the existing minute tick.

**Tech Stack:** React 19.3 + TypeScript (screens), FastAPI + SQLite (server), Playwright (browser checks).

**Spec:** docs/superpowers/specs/2026-12-28-time-blocks-design.md

## Global Constraints
- Nothing is written to any outside calendar.
- A task with no estimate gets a 30-minute block (estimates.ts GUESS = 30).
- Times snap to 15 minutes (plan.ts SNAP = 15).
- AGENTS.md: notes on every file, components in three files, theme colours only, files under 20 KB.

## Review Focus
1. A drop below the grid's last hour or above its first: clamp to the grid's range, never a time outside the day.
2. Stretching a block shorter than 15 minutes: keep it at 15.
3. A task dropped on a day other than the one it was planned for: it moves day and time together.
4. Dropping a done task on the grid: not offered (done rows don't drag) — no change.
5. An Assigned account dropping its own task on a time: allowed, as planning is (api/plan already in ASSIGNED).

---

## Release 1: the grid

### Task 1: Dropping on a time

**Files:**
- Modify: `stimworld/web/src/app/state/drag.ts` (the drop carries the pointer), `stimworld/web/src/app/state/drop.ts` (zone `time`)
- Create: `stimworld/web/src/app/state/timegrid.ts`, test `timegrid.test.ts`

**Interfaces:**
- Produces: `minuteAt(top: number, height: number, from: number, to: number, y: number): number` (snapped to SNAP, clamped to [from, to - SNAP]); `Drop.point?: { x: number; y: number }`; zone `time:<day>` reads `data-from` / `data-to` from the zone element and calls `placeTask(day, item, minute)`.

- [ ] Test `minuteAt`: (0, 600, 540, 1020, 0) → 540; y=300 → 780; y=599 → 1005; y=-50 → 540; y=650 → 1005; y=7 → 540 (snaps).
- [ ] Run, see it fail; write `minuteAt`; pass.
- [ ] `drag.ts` end(): add `point` to the drop, and a zone with no `ul[data-tasks]` but `data-time` is accepted as a target.
- [ ] `drop.ts`: `time` zone; oneChange gives none (one by one, each after the last).
- [ ] Commit.

### Task 2: The grid takes drops and stretches

**Files:** Modify `organisms/DayTimeline.tsx` (+ css, gallery), `state/timegrid.ts`

**Interfaces:**
- Produces: `DayTimeline` props `zone?: boolean` (renders `data-zone="time:<day>" data-time data-from data-to`) and `onStretch?: (item: Item, minutes: number) => void` (a handle on each block's bottom edge; minutes ≥ 15, snapped); `stretchTo(startMinute: number, pointerMinute: number): number`.
- [ ] Test `stretchTo(600, 640)` → 45; `(600, 605)` → 15; `(600, 600)` → 15.
- [ ] Implement, handle drawn on blocks when `onStretch` is given; saving PATCHes `estimate`.
- [ ] Commit.

### Task 3: Hours on Day and Week

**Files:** Modify `organisms/Schedule.tsx` (a List / Hours switch, Hours draws `DayTimeline` with `zone` and `onStretch`), `pages/Week.tsx` (an Hours switch showing each day's `DayTimeline` side by side; a phone shows the chosen day), `state/store.ts` ui `hours?: boolean` (remembered on the device, default on), tests: `browser_tests/test_time_grid.py`.
- [ ] Browser check: drag a task with no time from the day's list onto 2pm → planned_time 14:00, block 30 minutes; stretch it to 1 hour → estimate 60; on Week, drag a task from Tuesday's column onto Wednesday 10am → planned_day and time move; List / Hours switch returns to the list.
- [ ] Implement; checks pass; changelog 0.60.0; release.

## Release 2: the queue (planned after release 1 ships)

### Task 4: Queue part (server)
`app/engine/blocks.py` (BlocksPart): `due_block(now) -> dict | None`, `shift_after(item_id, now) -> list[changes]`, `skip(item_id)`, `start(item_id)`, run from `FocusPart.tick`. Tests: `tests/test_blocks.py` — asks once at a block's time; Start runs a pomodoro on the task; while timing, later blocks move back as a group, past meetings; past work_end a work block goes to the next work day's start; Skip sends it after the last block; completing the timed task asks the next due block now, or offers "Start now · Wait" if early; nothing is timed without Start; Assigned accounts' tasks don't start a queue.

### Task 5: Asking on screen and phone
Notification with actions `BLOCK_START:<id>` / `BLOCK_SKIP:<id>` / `BLOCK_NOW:<id>` through `notify`; an in-app banner in the Hud with the same buttons; Health tasks named "A task" off Stimworld. Tests in `tests/test_blocks.py` and `browser_tests/test_time_blocks.py`.
