# New-work inbox (roadmap #3)

Agreed with Pops on 27 December 2026: the design below, without keyboard keys for now.

## Why

New work arrives from Asana, starred Gmail, Home Assistant to-do lists and automations, and lands in its stream unseen. Pops wants nothing new to slip by, and each new task decided once, quickly, rather than piling up in Unplanned.

## What it does

- An **Inbox** view type: a fifth built-in tab, and a type in **+**. Its tab shows a count when anything is new. Assigned and Nothing accounts don't have it.
- **One task at a time**: title, where it came from, notes, due date and its link. Choices:
  - **Today**, **This week**, **Pick a day**, **Someday** (leave it unplanned).
  - **Stream**, **Importance** and **Focus**, which change the task but keep it in front of you.
  - **Done**, **Not mine** (archived in Stimworld only: nothing goes to Asana without Sync to Asana), **Later** (back tomorrow).
  - It moves on to the next by itself.
- **A list** in the same tab, to scan them all; opening one decides it as seen.
- A Calendar, Board, List or Table view isn't changed: inbox tasks show there as now.

## What counts as new

- A task that arrives from outside (Asana, Gmail, a Home Assistant to-do list or automation) after this release, with no planned day or week.
- Not: tasks you add, Blueprint rules, Health (medicine) tasks, anything already planned when it arrives.
- It leaves the inbox when it's planned (a day or a week), done, archived, opened, or decided Someday. **Later** hides it until tomorrow.

## How

- Two columns at the end of `db.py`: `inbox` (when it arrived) and `inbox_after` (a Later day).
- Set where Asana, Gmail and to-do sync insert tasks, and in `add_from_ha`, when unplanned.
- Cleared in `update_item` when `planned_day` or `planned_week` is set, and by status changes.
- `POST /api/items/{id}/inbox` with `{"seen": true}` (Someday, opened) or `{"later": true}`. Everything accounts only; a row in `test_access_levels.py`.
- Screens: `inbox` view type (server and `TYPES`), page `Inbox`, organism `TriageCard`, a count on the tab, the sheet tells the server when an inbox task is opened.

## Not now

- Keyboard keys (Pops: skip for now).
- Ticking several at once: that's roadmap #4.

## Plan

1. **Server**: migration, marking on arrival, clearing, the route, `inbox` and `inbox_after` in the task data, `inbox` view type and fifth built-in. Tests first: arrival marks, planning clears, Later hides until tomorrow, a local add isn't marked, Health isn't, access rows.
2. **Screens**: `state/inbox.ts` (what's new, in order; the actions), tests first; `TriageCard`, page `Inbox` (Card / List), tab count, the sheet's seen call.
3. **Browser checks** (desktop and phone): plan one Today and it's gone; Later; Not mine; Someday; the count; Assigned has no Inbox. Then release 0.50.0.
