# Saved views for tasks

Roadmap item 2. Pops said "Let's go" on 26 December 2026, after the table of tasks (item 1) was released.

## Why

Jira, Asana and Airtable all save named views, and the Blueprint already has them. Finding the same set of tasks again ("Asana by priority score", "Planned this week, by day") shouldn't mean setting up the table again each time.

## What it is

- A **Views** chip on the Streams page, in both List and Table, beside the List / Table switch (in the one row of tools on a phone). It's the same menu as the Blueprint's: use a view, save what you see now, update the view you're in, rename, delete, or leave the view. A dot after the name means what's on screen has changed since it was saved.
- **A view keeps**: List or Table, the search, and the whole table layout (columns, their order, hidden ones, names, sort, grouping and filters). Unlike the table on its own, a view keeps its filters, since that's the point of saving one.
- **A view doesn't keep Home / Work / Both** (my call). That switch changes by itself with working hours and place, and a view setting it would fight that. A view shows its tasks within whatever is chosen.
- Views are kept in Stimworld, for every device, like the Blueprint's.

## Approaches

1. **Share the Blueprint's views** (chosen). One menu and one set of save/update/rename/delete steps, given a "views model" the way tables are given a table model. On the server, one small module saves named views for both, under their own keys.
2. A second menu just for tasks: two copies to keep in step.

## Rules kept

- Privacy: task views are for Everything accounts, like the Streams page. Their routes are closed to Assigned and Nothing accounts, and `/api/state` sends them only to Everything accounts. A view stores only how tasks are shown, never tasks.
- The Blueprint's views keep working as before, under the same key.
- AGENTS.md component rules and sizes.

## Left to the builder

Wording, and the note shown beside each view in the menu.
