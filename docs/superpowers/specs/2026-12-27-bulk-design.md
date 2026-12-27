# Select many tasks (roadmap #4)

Agreed with Pops on 27 December 2026, with Assigned accounts included for their own tasks.

## What it does

- **Select** wherever tasks are listed (Day, Week, Month, Board, List, Inbox list, Table): Ctrl/⌘-click adds or removes, Shift-click selects a run; the Table has a tick-box column with one to select all shown; on a phone, press and hold a task to start, then tap others (dragging stays on the handle). A plain click still opens a task. Esc or **Clear** ends it.
- **A bar along the bottom**, "4 selected": **Today**, **This week**, **Pick a day**, **Unplan**; **Stream**, **Importance**, **Focus**; **Complete**, **Archive**, **Clear**.
- **Dragging** a selected task drags them all onto a day, stream or group, in their order.
- **One undo** puts every task back.

## Accounts

- Everything accounts: everything above.
- Assigned accounts: only their own assigned tasks, and only what they may do to one: plan, unplan, focus, complete. No Stream, Importance or Archive.
- Nothing accounts: nothing.

## How

- `POST /api/items/bulk` `{"ids": [...], "change": {one of: planned_day, planned_week, unplan, streams, importance, focus, complete, archive}}`, at most 200 ids. Each task goes through the same steps as its single route (so Asana, Gmail and to-do lists stay in step), then one undo step saves every task's before.
- Access: a `bulk` rule in `access/doors.py` for Assigned (every id theirs, change in plan / unplan / focus / complete), and rows in `test_access_levels.py`.
- Screens: `state/selection.ts` (ui.selected, toggle, range, clear), `SelectionBar` organism, `TaskRow` selected look, `TaskList` / `TaskTable` / `MonthDay` hand clicks to it, the drag carries the selection.

## Not now

- Due date, estimate or notes on many tasks at once.
