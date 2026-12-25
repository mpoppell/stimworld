# A table of tasks

Roadmap item 1. Pops approved this on 26 December 2026 ("run with it").

## Why

All four tools the roadmap compared have a table of work. Stimworld has one for places and things (the Blueprint table), but tasks only show as lists and stream columns. Saved views for tasks (item 2) come next and build on this.

## What it is

- **Where**: a **List / Table** switch on the Streams page. The Table shows every open task for the current Home / Work / Both choice and the page's search. The switch is kept on this device.
- **Columns**:
  - Shown at first: Task (pinned), Stream (its main one), Planned, Due, Importance, Estimate and From (Asana, Gmail and so on). Stream is shown so a phone, which can't drag, can move a task between stream groups from its Stream cell.
  - Can be turned on in Fields: Home/Work, In progress, Waiting, Asana's priority score, Time logged, Connections and Updated.
- **Each column heading** sorts, filters, groups, hides and renames, as in the Blueprint. Renames are kept on this device; the Blueprint's are shared, because they name fields everyone sees.
- **Group by**: Stream (the default, by a task's main stream), Planned, Importance, Home/Work, From, Due, or nothing.
- **Editing in cells**:
  - Planned, Due, Importance, Estimate and the title save in place.
  - A field that only goes to another app with "Sync to <app>" (today, an Asana task's title) reads as plain text, and tapping it opens the task, where the Sync button is.
  - Stream opens a card listing the streams, and picking one moves the task there, as dragging does. Connections and the like can't be changed in the table.
- **Dragging a row** onto another group changes that field. It moves the task to that stream, plans it for that day (or takes the plan off), or sets its importance. Groups by From, Home/Work, Due and nothing take no drop, so dragging there does nothing.
- **On a phone**: the same layout as the Blueprint table (one row of tools, a narrow pinned title, plain cells). Tapping a cell opens the pop-up card for that field; the card for the grouped field is how a task moves between groups.
- **Done tasks**: hidden, unless a filter on Status asks for them.

## Approaches

1. **Share the Blueprint table's parts** (chosen). One "table model" (columns, look, filters, groups, the column menu and Fields) used by both tables, each giving its own columns, values and cells.
2. A separate task table: quicker today, but two copies of sorting, filtering and the column menu to keep in step, and saved views would have to be built twice.

## Rules kept

- Privacy: the Streams page is for Everything accounts only. The table shows only what `/api/state` already holds for the account, and changes go through the same routes and checks as the task sheet.
- The Sync rule: nothing goes to Asana without "Sync to Asana".
- AGENTS.md component rules and sizes.

## Left to the builder

Column widths, the order of Fields, and wording.
