# Doses and reminders on the calendar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Show each dose (with what happened) and each reminded task's first reminder (with when it was done) as moments on the day's Schedule.

**Architecture:** The server sends `reminders` (from the task history, filtered like tasks) and, in the Health part only Everything accounts get, `dose_days`. The web app's day plan gathers both as `moments`, which the Schedule draws as rows (List) and markers (Hours).

**Tech Stack:** Python 3 / FastAPI / SQLite; React + TypeScript, Vitest; Playwright.

**Spec:** `docs/superpowers/specs/2026-12-29-calendar-moments-design.md`

## Global Constraints

- AGENTS.md rules: notes on every file, three files per component, theme colours and tokens only, files under 20 KB.
- Doses only for Everything accounts; nothing Health in Home Assistant's entities or calendars.
- Only the first reminder of a task shows. Nothing new is stored.
- Lengths and times read as elsewhere ("8:12 AM", "45 min").

## Review Focus

1. A task reminded, snoozed and reminded again shows once, at the first reminder. Test in Task 1.
2. A task reminded yesterday and done today: yesterday's row says "done Tue" (the day), today shows nothing for it. Test in Task 3.
3. A reminder set and then cleared (remind_at back to none) before it fired shows nothing. Test in Task 1.
4. A Health task's reminder for an Assigned account: not sent at all, since Assigned accounts don't get Health tasks. Test in Task 1.
5. A day with no Health copy (`S.health` missing): no dose rows and no error. Test in Task 3.

---

### Task 1: Reminders in the state

**Files:** Create `stimworld/app/engine/moments.py` (RemindersPart); modify `app/engine/__init__.py`, `app/engine/running.py`, `app/access/viewer.py`, `web/src/app/state/types.ts`. Test: `stimworld/tests/test_moments.py`, `stimworld/tests/test_access_levels.py`.

**Interfaces:** Produces `RemindersPart.reminders(self) -> list[dict]`, each `{"item_id": int, "at": ISO, "done": ISO | None, "later": bool}`, state key `"reminders"`, ordered by `at`. Fired ones: the first `activity` row of kind `reminded` per task, in the last 35 days, `done` = `completed_at` when the task is done. Waiting ones: open tasks with `remind_at` today after now and `reminded_at` null, `later: true`. Tasks that are gone are left out. `filter_state` keeps only those whose task is in the items sent. Web type `S.reminders?: { item_id: number; at: string; done: string | null; later: boolean }[]`.

- [ ] Tests: `test_first_reminder_only` (remind, snooze, remind again: one entry at the first); `test_done_time_is_kept`; `test_a_reminder_set_for_later_today`; `test_a_cleared_reminder_shows_nothing`; `test_a_deleted_task_shows_nothing`; in access, `test_assigned_sees_only_its_tasks_reminders` (and no Health task's).
- [ ] Run, see them fail; build; run `python -m pytest -q`; commit "Reminders in the state".

### Task 2: Doses of the last 35 days in Health

**Files:** Modify `stimworld/app/health/view.py`, `web/src/app/state/types.ts` (Health). Test: `stimworld/tests/test_health_view.py`.

**Interfaces:** Produces `health["dose_days"]: list[{"medicine_id": int, "day": "YYYY-MM-DD", "time": "HH:MM", "status": "taken"|"skipped"|"missed"|"due"|"later", "taken_at": ISO | None}]` from the `doses` table for the last 35 days and today, cancelled ones left out, statuses mapped with the existing `STATUS`.

- [ ] Tests: `test_dose_days_cover_the_past_and_today` (yesterday's doses with taken/skipped, today's later); `test_a_cancelled_dose_is_left_out`.
- [ ] Run, fail; build; run `python -m pytest -q`; commit "Doses of the last 35 days in Health".

### Task 3: Moments on the Schedule

**Files:** Modify `web/src/app/state/plan.ts` (`DayPlan.moments`), `organisms/Schedule.tsx` (+css), `organisms/DayTimeline.tsx` (+css, gallery), `molecules/ScheduleRow.tsx` (a `moment` look). Test: `web/src/app/state/agenda.test.ts`, `browser_tests/test_moments.py` (`COVERS = {"Schedule", "DayTimeline", "ScheduleRow", "DayHours"}`).

**Interfaces:** Consumes Tasks 1 and 2. Produces `DayPlan.moments: { kind: "dose" | "reminder"; minute: number; until: number | null; title: string; note: string; open: () => void }[]`: doses on that day (title the medicine's name from `S.health.medicines`; note "taken 8:12 AM", "skipped", "missed", "due", "later"); reminders whose first reminder is that day (note "done 3:02 PM", "done Wed" another day, "not done yet", or "later"); `until` is the done minute that day (24 h if later, now if not done and today) for the Hours line. List: one `ScheduleRow` each (`moment`, icon `medication` or `notifications`), in time order among the rest. Hours: a marker at `minute` in the tasks lane with a thin line to `until`, title `${title}, ${note}`, opening on tap.

- [ ] Tests: vitest `moments for a day: doses and first reminders, with what happened` (including no `S.health`, and a reminder done the next day); browser `test_a_reminder_shows_once_with_when_it_was_done` (a task reminded then done: one row with "done"), `test_hours_marks_a_reminder` (a marker with its title).
- [ ] Run, fail; build; `npm run map && npm run check && npm test && npm run build`; run the browser tests; commit "Doses and reminders on the Schedule".

### Task 4: Check, compare and open the pull request

- [ ] Server tests, web tests and every browser check, in chunks. compare.py for `today week planner`, pictures in `docs/differences/0.73.0/`. Version 0.73.0, changelog, pull request, checks green. Ask Pops about the pictures; merge, release and install after his OK.
