# Views as tabs, and the Calendar

Agreed with Pops on 26 December 2026, in conversation: approach A ("every tab is a view"), shipped in three releases in the order below. Asana's project tabs (List, Board, Timeline, Dashboard, Calendar and +) are the model.

## Why

Ways of seeing work are spread over the side bar today: Today, Week, Streams (with its own List / Table switch and Views menu) and Blueprint (Tree / Table / Map and another Views menu). Pops wants one row of tabs for the whole of Stimworld, with **+** to make a new view with the filters and grouping he chooses. He also wants the address to hold the exact view, as Asana's does, so a view can be bookmarked or linked. Today and Week become one **Calendar** with Day, Week and a new Month.

## Goals

- One tab row across the top of every page that shows work, the same tabs everywhere.
- **+** makes a view: pick a type, set filters, grouping and sort, and name it. Every device has it.
- The address holds the view and anything changed in it. A bookmark or a link opens exactly that.
- A Calendar tab with Day, Week (with a weekends toggle) and Month.
- Month: see task names on each day, click one to open it, and drag to change its planned day, with the extras listed in release 3.

## Non-goals (for now)

- Dashboard views. Pops: "Skip dashboard for now."
- A phone-specific Month (dots per day, tap for the list). The phone gets the same grid at its width for now.
- Multi-day tasks: a task has one planned day, not a start and an end.
- Moving the repo to private.

## Anti-goals

- A view type that only half works on a phone. Each type must work at 390 px, even if plainly.
- Losing anything that works today: Today's focus, next up, water meter and meeting questions; Week's dragging and its Work days / All week memory per Home and Work; the Blueprint's Tree, Table and Map; saved views already made.
- Old bookmarks (`#/today`, `#/week`, `#/week/2026-12-24`, `#/streams`, `#/blueprint`) that stop working.
- An address that can show an account something it couldn't otherwise see.

## Approaches

1. **Every tab is a view (chosen).** One list of views in Stimworld. Each has a name, a type and its own filters and grouping. The starting tabs are views too. **+** makes more, and saved views become tabs. The address names the view and carries changes.
2. **A tab bar over today's pages.** Quicker, but a "view" stays two things (a page, or a setup inside one), and **+** can only offer what each page already does.
3. **As 1, on React Router.** Saves writing address handling, but adds a library where Stimworld's own small router already copes.

## The design

### The tab row

```
[ Calendar | Board | Table | Blueprint | Asana by score | Wish list by room | + ]
```

- It sits below the top bar on Calendar, Board, Table, Blueprint and every view you make. Health, Valley and Settings stay in the side bar, and those pages don't show the row.
- The side bar's Today, Week, Streams and Blueprint entries become one **Views** entry, which opens the tab you were last on.
- **The starting tabs** are views that come with Stimworld and can't be deleted:
  - **Calendar**: tasks, Day / Week / Month.
  - **Board**: tasks in stream columns, today's Streams list.
  - **Table**: tasks, today's task table.
  - **Blueprint**: places and things: Tree, Table or Map.

  Their filters and grouping can be changed and saved like any view's. Each also has **Reset view**, which undoes what you saved.
- **Order**: drag tabs to reorder. A tab's menu (right-click, long-press, or its ▾) has Rename, Duplicate, Delete (not on starting tabs) and Copy link.
- **On a phone**: the row scrolls sideways, the current tab stays in view, and **+** stays at the end.

### Making a view with +

**+** opens a list of types, as Asana's does.

| For | Types |
| --- | --- |
| Tasks | Calendar, Board, List, Table |
| Places and things | Tree, Table, Map |

List is a plain list of task rows, grouped as you choose.

- Picking a type makes a new tab named after the type ("Table 2"), opens it, and highlights its name to type over.
- You set filters, grouping and sort with the view's own tools (column menus, Group by, Fields, the filter chips). They save into the view as you change them.
- A dot on the tab means you've changed it since opening and haven't saved. Changes not saved stay with that tab while the app is open, and in its address, so you can go to another tab and come back. Reloading keeps what the address holds.
- **Save** keeps the change; **Discard** goes back to what was saved.

My call: changes don't save by themselves. Matching today's saved views, you can try a filter without spoiling the view.

**Filters for every type of tasks view** use the task table's columns and their filters (Stream, Planned, Due, Importance, From, Home/Work, Status and the rest). Board, List and Calendar get a **Filter** button that opens the same column filters. A view doesn't set Home / Work / Both, because that switches with your working hours; a Home/Work filter covers it when wanted.

### Saved views become tabs

The Streams page's views (0.46.0) become tabs of type Board (saved as List, which was the stream columns) or Table. The Blueprint's become Tree, Table or Map, by the mode they were saved with. Names and setups stay the same, and the two Views menus go.

### The address

- A view: `#/v/<view id>`. Its sub-view and day where it has them: `#/v/calendar/week/2026-12-21`, `#/v/calendar/day/2026-12-26`, `#/v/calendar/month/2026-12`.
- Changes not saved go in the query: `#/v/table?group=planned&sort=due&q=tile&f.from=Asana`.
  - Filters are `f.<column>=<values>`: commas between values, and an operator before a colon where it isn't "is any of", as in `f.due=before:2027-01-01`.
- Opening such a link shows the view with those changes and its dot, ready to save.
- **Copy link** copies the address as it stands.
- Built-in ids: `calendar`, `board`, `table`, `blueprint`. Made views get short ids that never change, so a renamed view's links still work.
- **Old addresses move on:**

  | Old | New |
  | --- | --- |
  | `#/today` | `#/v/calendar/day/<today>` |
  | `#/week` | `#/v/calendar/week/<this Monday>` |
  | `#/week/<day>` | `#/v/calendar/day/<day>` |
  | `#/streams` | `#/v/board` |
  | `#/blueprint` | `#/v/blueprint` |

  `#/health`, `#/settings`, `#/display` and `#/health/medicine/3` stay as they are.
- An address never widens what an account sees: the server's access rules decide what comes back, and a view the account can't see falls back to Calendar.

### Accounts

- **Everything accounts** see every tab and can make, change and delete views. Views are kept for everyone with an Everything account, as saved views are now.
- **Assigned accounts** see Calendar and Blueprint only, as today. The Blueprint stays the tree to look at. They can't make, change or delete views, and their routes refuse it.
- **Nothing accounts** see none.

### Release 1: tabs, addresses and +

- The view list on the server: one place for every view, kept in Stimworld, with the old saved views moved in once.
- The tab row, the **+** list of types, tab menus, reordering, the dot with Save and Undo changes, and Copy link.
- The router: `#/v/...` addresses with their query, and the old addresses moved on.
- Board, List and Table as types of tasks views; Tree, Table and Map as types of things views. Calendar in release 1 shows today's Today and Week pages as its Day and Week, unchanged, so nothing is lost while release 2 joins them.

### Release 2: the Calendar, Day and Week

- **Day / Week / Month** sub-tabs (Month appears in release 3), arrows to step back and forward, and **Today** to jump home.
- **Day**: today's page and the one-day page become one.
  - On today, it shows focus, next up, the water meter and the meeting questions at the top, then the schedule and tasks.
  - On any other day, it shows that day's schedule and tasks.
  - Either way, the week's unplanned tasks are there to drag in.
- **Week**: as now, with its Work days / All week toggle, remembered for Home and Work.
- A Calendar view's filters apply to the tasks shown. Events from your calendars aren't filtered.

### Release 3: Month

- **A grid of weeks**, Monday first (Stimworld's week start), with each day's task names.
  - **Click a name** to open the task.
  - **Drag a name** to another day to change its planned day.
  - **Week numbers** sit down the left.
  - **The weekends toggle** is shared with Week.
- **Unplanned**: a side panel of tasks with no planned day, with a search box, to drag onto days. On a phone it opens as a sheet.
- **"+3 more"** on a crowded day opens that day's full list in place.
- **Add on a day**: hover a day for **+**, or double-click it, to add a task planned for it.
- **Across the month's edge**: the days just before and after the month show greyed, take drops, and open their own month when clicked.
- **Colour by** stream or Home/Work: a choice saved with the view. Stream colours come from the streams.
- **A day's load**: each day shows its total estimate ("3h 30m"). It turns amber past your working hours for that day (from Settings), and red past one and a half times them. A day with no working hours (a weekend, or none set) shows the total without a colour.
- **Meetings**: all-day events by name, and a count of timed ones ("4 meetings"), from the same calendars as Week.
- **Due dates**: a small flag on a task's due day. Dragging moves the planned day, never the due date.

## Wording

Pops, 26 December 2026: keep wording succinct wherever possible. Buttons and menu items are one or two words: **Save**, **Discard**, **Reset view**, **Rename**, **Duplicate**, **Delete**, **Copy link**, **Filter**, **Unplanned**, **Today**. Tabs are named by their type until renamed ("Table 2").

## Rules kept

- Privacy is checked on every change (AGENTS.md): new routes are closed to Assigned and Nothing accounts unless added on purpose, each gets a row in `test_access_levels.py`, and Health never shows through a view.
- Nothing goes to Asana without "Sync to Asana". Dragging in Month changes the planned day, which only Stimworld keeps.
- AGENTS.md component rules and file sizes. Each release's browser checks cover phone and desktop.
- Releases are merged and installed under Pops's standing go-ahead once every check passes.

## Left to the builder

- The look of the tab row within the theme.
- Short id format.
- Exactly how a view's dot and Save sit in the row.
- Where Copy link confirms.
- The order of types in the + list.
