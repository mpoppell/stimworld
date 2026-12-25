# The Blueprint table on a phone

Roadmap item 20. Agreed with Pops on 25 December 2026: "Keep it a table, just optimised for mobile. Then run with it".

## Why

At phone width the controls fill half the screen in four rows, only Name, Kind and part of In fit across, and the cells are small dropdowns and boxes that change by accident while scrolling. The task table (item 1) reuses whatever this makes.

## What changes, at phone width only (under 600 px)

- **One row of controls.** Search sits above the table. Below it, one row that scrolls sideways holds the same controls as before, in this order: Tree / Table / Map, Add (an icon), Wish list, Views, Rules, Group by, Fields, any filters, then the count. Nothing is taken away.
- **A narrower pinned name.** The Name column is about 132 px, pinned on the left, and a long name wraps to two lines, so three or four other columns show beside it.
- **Edit in a card.** Cells show their value as plain text, so nothing changes while scrolling. Tapping a cell opens a card from the bottom that changes just that field: a field with choices (kind, place, status, a choice field of your own) saves as soon as one is tapped; a typed field has Save and Cancel. The card also has "Open <name>" for the whole thing, as tapping the name does. A number cell (open tasks, files) still shows the thing in the tree. (Pops, 25 December 2026: "On mobile make edit possible with the pop up card", replacing the first version, where a tap on a row opened the sheet.)
- **Rows big enough to tap**: at least 48 px tall.
- Column headings keep their menus for sorting, filtering, hiding and naming.

The desktop table doesn't change.

## Approaches

1. **Rows as cards** (the first proposal): turned down. Pops wants it to stay a table.
2. **A phone look for the same table** (chosen): one component, so the task table gets the phone look by reusing it.
3. A separate phone table component: two of everything to keep in step, for no gain.

## Rules kept

- Privacy is unchanged: Assigned accounts get the tree to look at only, never the table (blueprintMode), which the Assigned Blueprint browser check covers.
- Components follow AGENTS.md: the phone look is an option on ThingCell (`still`), and BlueprintTable takes the page's controls as `lead` and places them first in its one row.

## Left to the builder

Exact widths and spacing, within the theme.
