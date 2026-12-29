# Planning in place Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Plan the day inside the Day view, drag tasks onto the Schedule with a preview, have Focus tasks place themselves, and keep worked time on the calendar.

**Architecture:** The server adds worked records (from `time_entries`) to the state, clears a task's time when its timer stops or pauses, places Focus tasks into free time, and leaves worked tasks out of Move the rest. The web app turns the Planner pop-up into a planning mode (`ui.planning`) laid out by a new organism beside the Schedule, adds a List drop zone and a sized ghost to the existing drag system, and draws worked records in Hours and List.

**Tech Stack:** Python 3 / FastAPI / SQLite; React 19.3 + TypeScript, Vitest; Playwright browser checks.

**Spec:** `docs/superpowers/specs/2026-12-29-planning-in-place-design.md`

## Global Constraints

- AGENTS.md rules: three files per component (`.tsx`, `.module.css`, `.gallery.tsx`), a note at the top of every file, no colours or sizes of its own (theme and `styles/tokens.css`), files under 20 KB (aim 12), `npm run map` after adding or renaming files.
- The Day view looks the same as now when not planning.
- Lengths are written "45 min", "1 h", "1 h 30 min".
- Worked records follow their task: same Home/Work context, only for accounts that can see the task, none for a deleted task (`item_id` null).
- Database changes, if any, go at the end of `app/db.py` (this plan needs none).
- Nothing is merged or released unless Pops says so; screen differences from compare.py are his to decide.

## Review Focus

1. A pomodoro that runs past midnight: its worked record belongs to the day it started and must not break the next day's Schedule. Test in Task 2.
2. Dropping onto the List Schedule when it is empty (no rows yet): the task must still get a time, from now on today or 9:00 another day. Test in Task 6.
3. Two tasks entering Focus at once (a bulk change) must not be placed into the same gap. Test in Task 4.
4. Pausing for a meeting (the timer's own `pause_for_meeting`) must not take the task's time off. Only the person's pause or stop does. Test in Task 3.
5. Leaving planning by going to another page must not leave `ui.planning` set, so the Day view is clean when you come back. Test in Task 7.

---

### Task 1: One way to write lengths

**Files:**
- Modify: `stimworld/web/src/app/state/dates.ts` (`minutes`)
- Test: `stimworld/web/src/app/state/dates.test.ts`, `browser_tests/test_month.py:61`, `browser_tests/test_time_grid.py` (labels in `test_stretch_again_and_again`)

**Interfaces:**
- Produces: `minutes(n: number): string` → `"45 min"`, `"1 h"`, `"1 h 30 min"`.

- [ ] **Step 1:** In `dates.test.ts` change the expectation to `["45 min", "1 h", "1 h 30 min"]`, and add `expect(minutes(150)).toBe("2 h 30 min")`.
- [ ] **Step 2:** Run `npx vitest run src/app/state/dates.test.ts` in `stimworld/web`. Expected: FAIL, got "1h 30m".
- [ ] **Step 3:** Change `minutes` to write `"${h} h ${m} min"` when there are minutes left over.
- [ ] **Step 4:** Run the vitest again. Expected: PASS. Change `test_month.py:61` to `"1 h 30 min"` and the stretch check's label to `"1 h 30 min"`.
- [ ] **Step 5:** `npm run build`, then `python -m pytest -q test_month.py test_time_grid.py` in `browser_tests`. Expected: all pass. Commit "Write lengths one way".

### Task 2: Worked records in the state

**Files:**
- Create: `stimworld/app/engine/worked.py` (WorkedPart, with its note)
- Modify: `stimworld/app/engine/__init__.py` (mix in WorkedPart), `stimworld/app/engine/running.py` (`state()` adds `"worked"`), `stimworld/app/access/viewer.py` (`filter_state`)
- Test: `stimworld/tests/test_worked.py`

**Interfaces:**
- Produces: `WorkedPart.worked(self) -> list[dict]`, each `{"item_id": int, "start": str ISO, "end": str ISO | None}`, entries started in the last 35 days with a non-null `item_id`, ordered by start. State key `"worked"`. In `filter_state`, non-Everything accounts keep only records whose `item_id` is in the items they are sent.
- Web type: `S.worked: { item_id: number; start: string; end: string | null }[]` in `state/types.ts`.

- [ ] **Step 1:** Write tests in `test_worked.py`:
  - `test_a_timer_run_is_a_worked_record`: start a pomodoro on a task, move the clock 20 min, stop. `state["worked"] == [{"item_id": id, "start": t0, "end": t0+20m}]`.
  - `test_the_running_one_has_no_end`: while running, `end is None`.
  - `test_a_deleted_task_leaves_no_record`: delete the task after stopping. `state["worked"] == []`.
  - `test_past_midnight_stays_on_its_start_day`: start 23:50, stop 00:20. The one record starts on the first day.
  - `test_assigned_sees_only_its_tasks_records`: an Assigned account's filtered state holds only records of tasks assigned to it.
- [ ] **Step 2:** Run `python -m pytest -q tests/test_worked.py` in `stimworld`. Expected: FAIL (KeyError 'worked').
- [ ] **Step 3:** Write `WorkedPart.worked`, add it to the state, and filter in `filter_state` (after `s["items"]` is set). Add `worked: []` to the web's empty state and type.
- [ ] **Step 4:** Run the tests again. Expected: PASS. Run `python -m pytest -q`. Expected: all pass.
- [ ] **Step 5:** Commit "Worked records in the state".

### Task 3: Stopping keeps what was worked

**Files:**
- Modify: `stimworld/app/engine/focus.py` (`timer_action`), `stimworld/app/engine/moving.py` (`move_rest`, `to_move`)
- Test: `stimworld/tests/test_pomodoro_focus.py`, `stimworld/tests/test_move_rest.py`

**Interfaces:**
- Produces: `FocusPart._off_schedule(self, item_id: int) -> None` sets `planned_time` to None, keeping `planned_day` and Focus, when the task is open. `MovingPart._worked_today(self) -> set[int]`, the task ids with a `time_entries` row started today.

- [ ] **Step 1:** Write the tests:
  - `test_stop_takes_the_time_off_and_keeps_focus`: start on a task, stop. The item has `planned_time is None`, `focus` true, `planned_day` today.
  - `test_pause_takes_the_time_off_and_resume_puts_it_back_from_now`: pause, so no time. Move the clock 10 min and resume. `planned_time` is now floored to 5 min.
  - `test_pausing_for_a_meeting_keeps_the_time`: `pause_for_meeting` leaves `planned_time` as it was.
  - `test_finishing_keeps_the_time`: complete the task while timed, then stop. `planned_time` unchanged.
  - In `test_move_rest.py`, `test_worked_today_is_not_moved`: a task with a passed block and a time entry today isn't moved and isn't counted in `to_move`.
- [ ] **Step 2:** Run them. Expected: FAIL on the time still being set and the worked task being moved.
- [ ] **Step 3:** In `timer_action`, read the timer's `item_id` before `pause` and `stop` (also the `toggle` pause branch) and call `_off_schedule` after. On `resume` (and the `toggle` resume branch) call `_focus_on_start` for that item. Skip `_worked_today()` ids in `move_rest`'s missed list and in `to_move`.
- [ ] **Step 4:** Run the tests again. Expected: PASS. Run `python -m pytest -q`. Expected: all pass, fixing earlier tests only where they assert the old stop behaviour.
- [ ] **Step 5:** Commit "Stopping keeps what was worked, and takes the time off".

### Task 4: Focus tasks place themselves

**Files:**
- Modify: `stimworld/app/engine/moving.py` (new method), `stimworld/app/engine/tasks.py` (`item_markers`), `stimworld/app/engine/bulk.py` (where focus is set for several), `stimworld/web/src/app/state/plan.ts` (`dayPlan` busy)
- Test: `stimworld/tests/test_focus_place.py`, `stimworld/web/src/app/state/planner.test.ts`

**Interfaces:**
- Produces: `MovingPart.place_in_focus(self, item_id: int) -> bool`. For an open task with no `planned_time`, it uses `_fit(b, _up5(now minute), today, busy, today)` with `busy` = today's meetings plus all of today's blocks (every context). If the day returned is today, it sets `planned_day` today and `planned_time`, logging "replanned". Otherwise nothing changes. It returns whether the task was placed. It is called after focus becomes true in `item_markers` and in bulk focus, one task at a time in order, so each sees the one before it as busy.
- `dayPlan`'s `busy` counts every open task placed that day, whatever its context. The drawn `tasks` stay as they are.

- [ ] **Step 1:** Write the tests:
  - `test_focus_puts_it_in_the_next_free_gap`: a meeting 10:00–11:00, now 9:40, a 30 min task → 11:00.
  - `test_a_hand_placed_time_stays`: a task at 15:00 put in Focus keeps 15:00.
  - `test_no_room_today_leaves_it_untimed`: now 16:50, work ends 17:00, a 60 min work task stays with `planned_time is None` and in Focus.
  - `test_two_at_once_get_different_gaps`: a bulk focus of two 30 min tasks at 9:00 → 09:00 and 09:30.
  - `test_a_home_task_counts_as_busy_for_work`: a Home block 9:00–9:30 pushes a Work focus task to 9:30.
  - In `planner.test.ts`, `dayPlan counts other contexts' tasks as busy`: in Work, a Home task at 9:00 for 30 min removes 9:00–9:30 from the gaps.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Write `place_in_focus` and call it. Change `dayPlan`'s busy.
- [ ] **Step 4:** Run the tests again, then `python -m pytest -q` and `npm test`. Expected: all pass.
- [ ] **Step 5:** Commit "Focus tasks place themselves".

### Task 5: Worked records and task buttons on the Schedule

**Files:**
- Modify: `stimworld/web/src/app/state/plan.ts` (`DayPlan.worked`), `organisms/DayTimeline.tsx` (+ css, gallery), `organisms/Schedule.tsx` (+ css, gallery), `molecules/ScheduleRow.tsx` (a `worked` look)
- Test: `browser_tests/test_worked.py` (`COVERS = {"DayTimeline", "Schedule", "ScheduleRow", "DayHours", "DayColumn"}`)

**Interfaces:**
- Consumes: `S.worked` (Task 2).
- Produces: `DayPlan.worked: { item: Item; start: number; end: number }[]`, the records starting on that day whose item is in `S.items` and `inContext`. A running one ends at `nowM`. In `DayTimeline` each is a block with `data-worked`, title `${title}, worked ${minutes(end - start)}`, not draggable, no stretch edge, which opens the task on tap. A timed task's planned block isn't drawn while its record runs. In the List Schedule each is a `ScheduleRow` with `worked`, `when` its start, `length` "worked N min".
- Schedule List task rows get the same buttons as TaskList: complete (`completeTask`/`restoreTask`), start or pause (`startTimer`), the original link (`originalLink`), and Move to tomorrow (`moveToTomorrow`), on open tasks.

- [ ] **Step 1:** Write the browser tests:
  - `test_worked_time_stays_after_stopping` (Hours): start a pomodoro on "UAT", wait until the server clock has moved (use the test server's clock control as in `test_pomodoro_focus.py`), stop. A `[data-worked]` block titled "UAT, worked …" is in the grid and the task is still in Focus.
  - `test_worked_rows_in_list`: the same in List shows "worked".
  - `test_schedule_row_has_task_buttons`: a planned task with an Asana link shows "Open in Asana" and a complete button in the List Schedule, and completing it from there marks it done.
- [ ] **Step 2:** `npm run build`, run the tests. Expected: FAIL.
- [ ] **Step 3:** Build it, with gallery examples for a worked block and a worked row.
- [ ] **Step 4:** `npm run map && npm run check && npm test && npm run build`, then the tests. Expected: all pass.
- [ ] **Step 5:** Commit "Worked records and task buttons on the Schedule".

### Task 6: Drag with a preview, in Hours and List

**Files:**
- Create: `stimworld/web/src/app/state/slots.ts` (+ `slots.test.ts`)
- Modify: `state/drag.ts` (`showTime` sizes the ghost; new `showSlot`), `state/drop.ts` (zone `slot`), `organisms/DayTimeline.module.css` (ghost block), `organisms/Schedule.tsx` (+ css)
- Test: `browser_tests/test_time_grid.py`

**Interfaces:**
- Produces: `slotTime(rows: { start: number; end: number }[], index: number, length: number, earliest: number): number` in `state/slots.ts`. With a row above, the slot is `up5(above.end)`. With none, it is `below.start - length`. With no rows at all, it is `earliest`. The result is never before `earliest`, and is snapped to 5. `earliest` is now rounded up to 5 on today, else 9:00. `slotIndex(list: HTMLElement, y: number): number` gives the gap under the pointer.
- The List Schedule's `<ul>` gets `data-zone="slot:<day>"` and `data-slots`, and each row `data-start`/`data-end` in minutes. `drag.ts` treats `data-slots` like `data-time`: it doesn't move the row into the list. It shows a line (`data-dropping`, `--slot`) with the time it would give, as text from `timeLabel`. Dropping calls `placeTask(day, item, slotTime(...))`.
- Hours' ghost is a block of the held task's estimate (`--drop-height` = `estimateOf(item).m * scale`), at the minute snapped to `SNAP`, with its start time shown.

- [ ] **Step 1:** Write the tests:
  - `slots.test.ts`: after a 9:00–10:00 row → 600. Before a 10:00 row with length 30 → 570. Empty list with earliest 545 → 545. Before a row at 8:00 when earliest is 9:00 → 540.
  - Browser `test_drop_between_rows_in_list`: two tasks at 10:00 (30 min) and 14:00. Drag a third between them in List. The line shows "10:30" while held, and the task gets "10:30".
  - Browser `test_drop_on_an_empty_list`: on a future day with nothing, dropping gives "09:00".
  - Browser `test_hours_ghost_has_the_tasks_length`: holding a 60 min task over Hours shows a ghost about 60 × the grid's scale tall.
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Build it.
- [ ] **Step 4:** `npm run map && npm run check && npm test && npm run build`, then `python -m pytest -q test_time_grid.py`. Expected: all pass.
- [ ] **Step 5:** Commit "Drag onto the Schedule with a preview".

### Task 7: Plan the day in the Day view

**Files:**
- Create: `stimworld/web/src/app/state/planning.ts`, `organisms/PlanningBoard.tsx` (+ `.module.css`, `.gallery.tsx`)
- Modify: `state/store.ts` (`ui.planning`), `state/route.ts` or the view change (clear on leaving), `pages/Today.tsx`, `pages/WeekDay.tsx`, `organisms/Schedule.tsx` (button), `organisms/DayHours.tsx` (`onTime`), `organisms/When.tsx`, `organisms/Navigation.tsx`, `state/commands.ts`, `organisms/Dialogs.tsx`, `state/dialogs.ts`
- Delete: `organisms/Planner.tsx`, `.module.css`, `.gallery.tsx`, and `openPlanner`. Keep `state/planner.ts` (its sums).
- Test: `browser_tests/test_planning.py` (`COVERS = {"PlanningBoard", "Today", "WeekDay", "Schedule", "DayHours", "planning"}`), replacing `test_actions.py::test_planner_gives_and_takes_a_time` and `test_dialogs.py`'s two planner tests.

**Interfaces:**
- Produces in `state/planning.ts`: `ui.planning: { day: string; pick: number | null } | null`. `startPlanning(day = todayIso(), pick: number | null = null): void` goes to Today for today, or to that day's WeekDay, sets Hours on, sets `ui.planning` and calls `changed()`. `stopPlanning(): void`. `pickToPlace(id: number | null): void`. Any view change other than to the planning day clears `ui.planning`.
- `PlanningBoard({ day, schedule, children, onFill, onClear, onDone })`: a header with "Fill the gaps", "Clear the plan" and "Done", the schedule in the left column, and the children (task lists) in the right. At 599 px and under, the lists go under the schedule. The page decides what goes in.
- On Today while planning: the board's schedule is `<Schedule />`. Its lists are Focus, Carried over, Today, then Unplanned open in its section. On a WeekDay: that day's tasks, Carried over and Unplanned, with no Focus. Not planning: the page is exactly as now.
- While planning, tapping a task row picks it (`pickToPlace`, shown with `picked`), and tapping a time in Hours places the picked task there (`placeTask`). `DayHours.onTime` does this instead of opening the pop-up. "When → At a time today" calls `startPlanning(today, item.id)`.

- [ ] **Step 1:** Write the browser tests:
  - `test_plan_the_day_opens_beside_the_schedule`: press "Plan the day" on Today. No dialog opens. The Hours grid and a Focus list are side by side, with the list's left edge right of the grid's right edge, at 1400 px wide.
  - `test_drag_from_the_lists_while_planning`: drag a Today task onto 11:00 → it gets "11:00".
  - `test_fill_and_clear_from_the_header`: Fill the gaps gives both open tasks times. Clear the plan takes them off.
  - `test_done_leaves_the_day_view_as_it_was`: after Done, the page's sections and their order are the same as before pressing Plan the day.
  - `test_leaving_the_page_ends_planning`: go to Week and back. Not planning.
  - `test_at_a_time_today_picks_the_task`: "When → At a time today" opens planning with the task picked. Tapping 15:00 in Hours gives it 15:00.
  - `test_planning_another_day`: "Plan this day" on a WeekDay shows no Focus list, and a drop sets that day.
  - `test_phone_stacks_the_lists_under_the_schedule`: at phone width the list's top is below the grid's bottom.
- [ ] **Step 2:** `npm run build`, run them. Expected: FAIL.
- [ ] **Step 3:** Build it, delete the pop-up and the old planner tests, and `npm run map`.
- [ ] **Step 4:** `npm run check && npm test && npm run build`, then `python -m pytest -q $(python affected.py origin/master)` in `browser_tests`, in foreground chunks of under 590 s. Expected: all pass.
- [ ] **Step 5:** Commit "Plan the day in the Day view".

### Task 8: Check, compare and open the pull request

**Files:**
- Modify: `stimworld/config.yaml`, `stimworld/app/__init__.py` (next minor after master's version), `stimworld/CHANGELOG.md`

- [ ] **Step 1:** Run the full server tests (`python -m pytest -q` in `stimworld`) and every browser check, in chunks. Expected: all pass.
- [ ] **Step 2:** Run compare.py against `../before` rebuilt from master for `today week` and the valley. Put the pictures from `differences/` in `docs/differences/<version>/`. Expected: differences only where this plan changed things (List rows' buttons, length wording).
- [ ] **Step 3:** Bump the version, write the changelog, push, and open the pull request with the pictures. Wait for its checks. Expected: green.
- [ ] **Step 4:** Ask Pops about the differences. Merge, release and install only after his OK.
