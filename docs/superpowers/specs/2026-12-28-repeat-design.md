# Repeat on any task (roadmap #5)

Agreed with Pops on 28 December 2026.

## What it does

- A **Repeat** field on a task made in Stimworld: **Never**, **Daily**, **Weekdays**, **Weekly** (ticked days), **Monthly** (same date, or the same weekday such as the 2nd Tuesday), **Yearly**, or **Every N days / weeks / months**; and **On a schedule** or **After it's done**.
- **Completing it** makes a copy for the next date: title, notes, stream(s), importance, estimate, Home/Work and who it's assigned to. The done one stays done.
  - Planned day → the copy is planned on the next date; a due date moves by the same step. Neither → the copy is planned on the next date.
  - On a schedule, the next date is the next one ahead of today (missed ones don't pile up). After it's done, it counts from the day it's finished.
- **Undo** (or restoring the done one) takes the copy away again, if it hasn't been changed.
- A ↻ note on the row ("Every week"), and a **Repeat** column for the Table.
- **Never** stops it; archiving or deleting stops it too.
- Not for Asana, Gmail, Home Assistant to-do list or medicine tasks. Blueprint "copy" rules carry on as they are.
- Assigned accounts can complete one (which makes the next), but not change Repeat.

## How

- Kept in the task's `extra` as `repeat`: `{"every": 1, "unit": "day" | "week" | "month" | "year", "on": [0..6] (week), "by": "date" | "weekday" (month), "after_done": false}`. No database change.
- `app/repeat_dates.py`: `next_date(rule, base, today)`, pure and tested on its own.
- `app/work/repeats.py`: checking and saving a rule (`PATCH /api/items/{id}` with `repeat`), the copy on complete, taking it back on undo or restore.
- Screens: `state/repeat.ts` (words for a rule, the choices), a Repeat field in the open task, the ↻ fact, a Table column.

## Not now

- "every Monday" in quick add; repeating subtasks with their task.
