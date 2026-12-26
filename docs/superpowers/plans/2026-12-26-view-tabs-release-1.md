# Views as tabs, release 1 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One row of view tabs for the whole of Stimworld, with + for new views, view addresses that can be bookmarked, and saved views turned into tabs. The Calendar tab shows today's Today and Week pages, unchanged.

**Architecture:** The server keeps one list of views: four built-ins, overlaid by what you've saved, plus the views you make, in your order. The screens keep a draft of each tab's setup while the app is open. Switching tabs applies a tab's draft to the state the pages already read: the task table's layout, the Blueprint's mode and layout, the search, and `ui.view`. So Today, Week, Streams and Blueprint keep working with small changes. The router reads `#/v/<id>[/<sub>/<date>][?changes]` and writes changes back with `history.replaceState`.

**Tech Stack:** FastAPI + SQLite kv (server); React 19.3 + TypeScript + Vitest (screens); Playwright (browser checks).

**Spec:** `docs/superpowers/specs/2026-12-26-view-tabs-design.md` (Release 1 section, plus The tab row, Making a view with +, Saved views become tabs, The address, Accounts, Wording).

## Global Constraints

- Wording is one or two words: **Save**, **Discard**, **Reset view**, **Rename**, **Duplicate**, **Delete**, **Copy link**, **Filter**, **Today**. A new tab is named by its type until renamed ("Table 2").
- Built-in view ids: `calendar`, `board`, `table`, `blueprint`. They can't be deleted. DELETE on one resets it (**Reset view**).
- Types: tasks `calendar`, `board`, `list`, `table`; things `tree`, `things-table`, `map` (shown as Tree, Table, Map).
- A view never sets Home / Work / Both.
- Old addresses move on:

  | Old | New |
  | --- | --- |
  | `#/today` | `#/v/calendar/day/<today>` |
  | `#/week` | `#/v/calendar/week/<this Monday>` |
  | `#/week/<day>` | `#/v/calendar/day/<day>` |
  | `#/streams` | `#/v/board` |
  | `#/blueprint` | `#/v/blueprint` |

  `#/health…`, `#/settings` and `#/display` stay.
- Query keys: `q` (search), `group`, `sort` (`<key>:<1|-1>`), `mode` (things), and filters as `f.<column>=<values>`. Values are comma-separated, with an operator before a colon where it isn't "any", as in `f.due=before:2027-01-01`.
- Accounts:
  - Everything accounts see every tab and can change views.
  - Assigned accounts see Calendar and Blueprint, with no + and no Save, and their routes refuse changes.
  - Nothing accounts see none.
  - New routes go in `test_access_levels.py`.
- AGENTS.md: notes on every file, files under 12 KB (20 KB fails), the three-file components, theme colours only, `npm run map` after new files.

## Review Focus

1. **A link to a view that was deleted, or that an Assigned account can't see**, falls back to Calendar with no error. Test in Task 3 (`unknown or unseen tab falls back to calendar`).
2. **A query with a bad value** (`sort=zzz`, `f.nope=x`, `group=<unknown>`) is ignored, not applied. Test in Task 2 (`a bad query is ignored`).
3. **Switching tabs and coming back keeps unsaved changes, and reloading keeps what the address holds.** Test in Task 2 (`drafts survive switching`) and Task 6 (browser).
4. **The old saved views move across once**, even when the move runs again on the next start. Test in Task 1 (`moving the old views happens once`).
5. **Deleting the tab you're on** goes to Calendar. Test in Task 6 (browser).

---

### Task 1: The views on the server

**Files:**
- Create: `stimworld/app/views_list.py` (built-ins, overlay, order, the one-time move)
- Modify: `stimworld/app/api/views.py` (replace the task-views routes)
- Modify: `stimworld/app/api/blueprint.py` (remove the `/register/views` routes)
- Modify: `stimworld/app/engine/running.py` (state `views`, drop `task_views`)
- Modify: `stimworld/app/access/viewer.py` (Assigned: built-in calendar and blueprint only)
- Modify: `stimworld/app/register/views.py` (drop `views` from `view()`)
- Test: `stimworld/tests/test_views_list.py`, `stimworld/tests/test_access_levels.py`
- Remove: `stimworld/tests/test_task_views.py`, and the `/register/views` tests (move their cases into the new file)

**Interfaces:**
- Produces:
  - `ViewsList(db).all() -> list[dict]`. Each item is `{id, name, type, source: "tasks"|"things", setup: dict, built_in: bool}`, in your order.
  - Built-ins first: Calendar, Board, Table, Blueprint.
  - Routes:
    - `POST /api/views {type, name?, setup?}` → `{view}`. The name defaults to the type's label, numbered if taken ("Table 2").
    - `PATCH /api/views/{id} {name?, setup?}`.
    - `DELETE /api/views/{id}`: removes a made view, or resets a built-in.
    - `PUT /api/views/order {ids: [...]}`.
  - `/api/state` gains `views`. `task_views` and `register.views` go.

- [ ] **Step 1: Write `tests/test_views_list.py`**

  Tests:
  - `test_the_four_built_ins_come_first`: names `["Calendar", "Board", "Table", "Blueprint"]`, types `calendar, board, table, tree`, `built_in` true.
  - `test_make_rename_save_and_delete`: POST `{type: "list"}` gives name "List". A second gives "List 2". PATCH name and setup. DELETE removes it.
  - `test_a_built_in_is_reset_not_deleted`: PATCH Table's setup, DELETE it, and it's back with its first setup.
  - `test_order`: PUT order, and `all()` follows it. Ids not in the list keep their place after.
  - `test_a_bad_type_or_huge_setup_is_refused`: type `"dashboard"` → 422. A 30 KB setup → 422.
  - `test_moving_the_old_views_happens_once`: seed kv `task_views` with a list one (`as: list`) and a table one, and `register_views` with a map one. Start: three tabs, of types board, table, map. Start again: still three.
  - Access: Em's state `views` is exactly built-ins calendar and blueprint. Em gets 403 on POST, PATCH, DELETE and PUT order. Add the rows to `test_access_levels.py`.

- [ ] **Step 2: Run them, and see them fail**

  Run: `cd stimworld && python -m pytest -q tests/test_views_list.py`. Expected: fail (routes missing).

- [ ] **Step 3: Write `views_list.py`, the routes and the state**

  - `SavedViews(db, "views")` keeps made views and built-in overrides as stored items. The kv `views_order` keeps the order. The kv `views_moved` marks the one-time move.
  - Built-in first setups:
    - calendar: `{sub: "day"}`
    - board: `{}`
    - table: `{}`
    - blueprint: `{mode: "tree"}`
  - Remove the old routes and their callers' tests.

- [ ] **Step 4: Run the server tests**

  Run: `python -m pytest -q`. Expected: all pass.

- [ ] **Step 5: Commit** "View tabs 1: one list of views on the server, the old saved views moved in once"

### Task 2: Tabs and their addresses (screens state)

**Files:**
- Create: `web/src/app/state/tabs.ts` (the tabs, drafts, dirty, the steps)
- Create: `web/src/app/state/address.ts` (setup ⇄ query)
- Test: `web/src/app/state/tabs.test.ts`, `web/src/app/state/address.test.ts`
- Remove: `state/views.ts`, `state/task-views.ts`, `state/blueprint-views.ts`, `state/views.test.ts`

**Interfaces:**
- Consumes:
  - `S.views` (Task 1).
  - `taskTable` (`state/task-table`).
  - `tableLook` / `setTableLook` (`state/blueprint-table`).
  - `blueprintMode` / `setBlueprintMode` (`state/blueprint`).
- Produces:
  - `type TabView = { id: string; name: string; type: string; source: "tasks" | "things"; setup: Dict<unknown>; built_in: boolean }`
  - `TYPES: { type, source, label, icon }[]`, in + order: Calendar, Board, List, Table, Tree, Table, Map.
  - `tabs(): TabView[]` (filtered by access) and `currentTab(): TabView`.
  - `openTab(id: string): void`: saves the current draft, applies the next tab's draft or setup, and sets `ui.tab`.
  - `tabDirty(id: string): boolean`.
  - Steps, each a server call through `act`:
    - `saveTab(): Promise`
    - `discardTab(): void`
    - `resetTab(id: string): Promise`
    - `newTab(type: string): Promise<TabView>`
    - `renameTab(id: string, name: string): Promise`
    - `duplicateTab(id: string): Promise`
    - `deleteTab(id: string): Promise`: if it's the current tab, goes to Calendar.
    - `moveTab(id: string, before: string): Promise`
  - `snapshot(source): Dict<unknown>`, which reads what's on screen:
    - tasks: `{search, table: {order, hidden, sort, group, filters, labels}}`
    - things: `{mode, wish, search, table: {…}}`
  - `apply(source, setup)`.
  - From `address.ts`:
    - `toQuery(setup: Dict<unknown>, saved: Dict<unknown>): string`
    - `fromQuery(query: string, saved: Dict<unknown>, source): Dict<unknown>`, which ignores bad keys and values.
    - `tabAddress(tab: TabView): string`.

- [ ] **Step 1: Write the tests**

  - `address.test.ts`:
    - A setup with group `col:planned`, sort `due:1`, search `tile` and filter `from` any [Asana] gives exactly `group=col%3Aplanned&sort=due%3A1&q=tile&f.from=Asana` against an empty saved setup, and `fromQuery` gives it back.
    - `before:2027-01-01` round-trips.
    - `a bad query is ignored`: `sort=zzz&f.nope=x&group=wat` gives the saved setup.
  - `tabs.test.ts`:
    - `drafts survive switching`: change the table tab's group, open board, open table, and the group is still changed and `tabDirty("table")` is true.
    - `discardTab` restores.
    - `saveTab` sends `PATCH api/views/table` with the snapshot.
    - `newTab("list")` sends `POST api/views {type: "list"}`.
    - An Assigned account's `tabs()` is calendar and blueprint.

- [ ] **Step 2: Run them, and see them fail**

  Run: `cd web && npx vitest run src/app/state/tabs.test.ts src/app/state/address.test.ts`. Expected: fail (modules missing).

- [ ] **Step 3: Write `tabs.ts` and `address.ts`**

  Drafts live in `ui.tabDrafts: Dict<Dict<unknown>>`. Dirty means `JSON.stringify(draft or snapshot) !== JSON.stringify(saved setup)`.

- [ ] **Step 4: Run all screen tests**

  Run: `npm test`. Expected: all pass.

- [ ] **Step 5: Commit** "View tabs 2: tabs, their drafts and their addresses"

### Task 3: The router

**Files:**
- Modify: `web/src/app/state/route.ts`, `web/src/app/state/names.ts` (TITLES), `web/src/app/state/access.ts`
- Test: `web/src/app/state/route.test.ts`

**Interfaces:**
- Consumes: `tabs`, `openTab` and `fromQuery` (Task 2).
- Produces:
  - `route()` sets `ui.tab` and sets `ui.view` from the tab's type:
    - calendar day today → `today`
    - calendar day another day → `week` with `ui.weekDay`
    - calendar week → `week` with `ui.weekStart`
    - board → `streams`
    - table → `streams` with `ui.streamsAs = "table"`
    - list → `list`
    - tree, things-table or map → `blueprint`
  - It applies the query over the tab's draft.
  - `syncAddress(): void` writes the current tab's address with `history.replaceState` when it differs.

- [ ] **Step 1: Write the tests**

  - Each old address in Global Constraints moves to its new one.
  - `#/v/table?group=col:importance` opens Table with that group.
  - `unknown or unseen tab falls back to calendar`: `#/v/zz` gives calendar. As Assigned, `#/v/table` gives calendar.
  - `#/health/medicine/3` still opens the medicine.

- [ ] **Step 2: Run them, and see them fail**

- [ ] **Step 3: Write it**

- [ ] **Step 4: `npm test` passes**

- [ ] **Step 5: Commit** "View tabs 3: view addresses, and the old ones move on"

### Task 4: Every tasks view filters

**Files:**
- Modify: `web/src/app/state/filters.ts` (`visibleItems` also passes the current tasks tab's table filters)
- Create: `web/src/app/pages/List.tsx` (the List type: `taskGroups(taskRows())` as headed `TaskList`s), with `List.module.css`
- Test: `web/src/app/state/filters.test.ts` (or the existing file for filters)

**Interfaces:**
- Consumes: `taskTable`, `taskValue`, `passes`, and `currentTab()` (Task 2).
- Produces:
  - `matchesView(item: Item): boolean`, used by `visibleItems`. It's true when the current tab isn't a tasks tab.

- [ ] **Step 1: Write the test**

  On a board tab with filter `from` any [Asana], `visibleItems()` has only Asana tasks. On the blueprint tab it has all.

- [ ] **Step 2: See it fail**

- [ ] **Step 3: Write `matchesView` and the List page**

  The List page goes in `PAGES` in `CurrentPage.tsx` and in TITLES.

- [ ] **Step 4: `npm test` passes**

- [ ] **Step 5: Commit** "View tabs 4: every tasks view filters, and the List type"

### Task 5: The tab row and its parts

**Files:**
- Create: `web/src/app/organisms/TabBar.tsx` (+ `.module.css`, `.gallery.tsx`):
  - the tabs, with a dot on a changed one
  - **Save** and **Discard** when the current tab is changed
  - the + menu of TYPES
  - a tab's menu: Rename, Duplicate, Delete or Reset view, Copy link
  - reordering by dragging
  - scrolling sideways on a phone with the current tab kept in view
  - `syncAddress()` in an effect
- Create: `web/src/app/molecules/DaySwitch.tsx` (+ css, gallery): Day / Week for the Calendar tab, shown on Today and Week.
- Create: `web/src/app/organisms/ViewFilter.tsx` (+ css, gallery): a **Filter** button whose popover lists the task columns. Picking one opens `ColumnMenu` for it; the chips of active filters show beside it. For Board, List and Calendar.
- Modify:
  - `pages/App.tsx`: render `TabBar` on tab pages (`today`, `week`, `streams`, `list`, `blueprint`).
  - `organisms/Navigation.tsx`: one **Views** entry, `#/v/<ui.lastTab ?? "calendar">`, replacing Today, Week, Streams and Blueprint, in the side bar and the bottom bar. Plan stays.
  - `pages/Streams.tsx`: drop the List / Table switch and the Views menu; the tab decides.
  - `pages/Blueprint.tsx`: drop the Views menu. Its Tree / Table / Map switch stays and changes the tab's draft.
  - `state/keys.ts`: the number keys open tabs 1 to 9.
- Remove: `organisms/ViewsMenu.*`

**Interfaces:**
- Consumes: everything from Tasks 2 to 4.

- [ ] **Step 1: Write the gallery examples**

  They use made-up views: built-ins only; one made tab changed (with its dot); a phone-wide row.

- [ ] **Step 2: Write the parts**

- [ ] **Step 3: Run the checks**

  Run, in `web`: `npm run map && npm run check && npm test && npm run build`. Expected: all pass, the map is current.

- [ ] **Step 4: Commit** "View tabs 5: the tab row, + and Filter"

### Task 6: Browser checks, and the old ones moved over

**Files:**
- Create: `browser_tests/test_tabs.py` (`COVERS = {"TabBar", "DaySwitch", "ViewFilter", "List", "Navigation", "route", "tabs"}`)
- Modify: browser tests that open old addresses or the removed switches and menus. Old addresses still work through redirects. Tests that set `sw-streams-as` or use the Views menus move to `#/v/table` and tabs. Tests that click the side bar's Today, Week, Streams or Blueprint links click Views and the tab instead.

Tests:
- `test_tabs_and_plus`:
  - The row shows Calendar, Board, Table, Blueprint.
  - + Table makes "Table 2" and opens it.
  - Grouping by planned shows a dot. The address holds `group=col%3Aplanned`.
  - **Save** clears the dot.
  - Reloading keeps the tab.
  - Rename it to "By plan".
  - Copy link (read the clipboard or the confirm).
- `test_a_bookmark_opens_the_view_with_its_changes`: open `#/v/table?group=col:importance&q=tile` directly. It's grouped by importance, the search holds "tile", and there's a dot.
- `test_old_addresses_still_work`: `#/today`, `#/week`, `#/streams` and `#/blueprint` each land on their tab.
- `test_deleting_the_tab_youre_on_goes_to_calendar`.
- `test_switching_keeps_unsaved_changes`.
- `test_filter_on_board`: Filter → From → Asana. Only Asana tasks in the board's columns.
- `test_an_assigned_account_gets_calendar_and_blueprint`: no +, no Save, `#/v/table` lands on Calendar.
- `test_on_a_phone`: the row scrolls, the current tab is in view, and + is reachable. Take pictures for Pops.

- [ ] **Step 1: Write the tests, and see the new ones pass on the build**

  Run: `cd browser_tests && python -m pytest -q -p no:cacheprovider test_tabs.py`. Expected: pass.

- [ ] **Step 2: Run every browser check, and fix what moved**

  Run: `python -m pytest -q -p no:cacheprovider`. Expected: all pass.

- [ ] **Step 3: Commit** "View tabs 6: browser checks for tabs; older checks moved to tabs"

### Task 7: Release 0.47.0

- [ ] **Step 1: Version 0.47.0** in `config.yaml` and `app/__init__.py`, with a succinct CHANGELOG entry.

- [ ] **Step 2: Run every check**

  Run: server `python -m pytest -q`, screens `npm run check && npm test && npm run build`, integration, browser. Expected: all pass.

- [ ] **Step 3: Push, open the PR, merge when the checks pass, and install**

  Under the standing go-ahead: push the branch, open the PR, merge when its checks pass, then install it in Home Assistant and check the app log.
