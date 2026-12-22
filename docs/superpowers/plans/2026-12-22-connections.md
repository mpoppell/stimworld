# Connections for everything Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One connections list joining tasks, things (places, people, things) and meetings, with one Connect search box, an outline view, To get lists, remembered (and recurring) meetings, released as Stimworld 0.31.0.

**Architecture:** A new `connections` table (both ends typed: `task`, `thing`, `meeting`) and a `meetings` table replace the task `links` table, the Blueprint `ties` table and `items.thing_id` as the source of truth. `app/connections.py` owns every read and write of it; `Links` (task-to-task rules, Waiting, Asana mirroring) and `Register` (ties, where) keep their public methods but call it. `items.thing_id` stays as a copy of the main place so rules, the floor map and Blueprint counts are untouched.

**Tech Stack:** Python 3.13, FastAPI, SQLite, vanilla JS (`el()` helper), pytest, Playwright for Python.

**Spec:** `docs/superpowers/specs/2026-12-22-connections-design.md`

## Global Constraints

- End kinds: `task`, `thing`, `meeting`. Connection kinds: `connected` (default), `dependency`, `subtask`, `leads_to`, `where`, `get`, `connects_via`, `member_of`, `lent_to`.
- Allowed ends per kind (from the spec's table): connected any↔any; dependency task→task|thing|meeting; subtask task→task; leads_to task→task|meeting; where task|meeting→thing; get task→thing|task; the three ties thing→thing. Anything else: `LinkError("Those two can't be connected that way")`.
- Labels shown: Connected; Waiting on / Needed for; Part of / Subtasks; Leads to / Led to by; Where / Here; To get / Get on; Connects via; Member of; Lent to.
- Waiting on a task clears itself (as today); waiting on a thing or meeting sets Waiting and never clears it automatically.
- Nothing finishes on its own: when a task's To get list has no unticked entries left, it shows "All got. Complete the trip?".
- Ticking a thing makes it Owned (from Wish list); unticking puts it back to Wish list only if ticking changed it. Ticking a task completes it; unticking reopens it.
- Make a thing from this: name = task title, notes = task description, place = task's main place, status Wish list, Connected to the task.
- Recurring: "This one" / "Every one". A series is keyed `calendar:uid` (no occurrence); with no uid, `calendar:title:<title>`.
- Meeting read-ahead: 90 days, once a day, only for remembered meetings.
- Backup before the move: `stimworld.db.before-connections` beside the database.
- Phone first: outline one column, rows ≥ 44 px, no page-level sideways scrolling.
- Privacy QA (standing rule): every connection read goes through `Connections.for_end()` / `Connections.around()`; `tests/test_access.py` gets a note row saying so.
- Release 0.31.0.

## Review Focus

- A connection whose other end is a deleted (gone) task disappears from every list and comes back when the delete is undone. Test: Task 2.
- The data move on a real database with Asana-origin links keeps `origin` and `auto_waiting`, and a second app start doesn't move anything twice. Test: Task 1.
- Connect search with an empty or one-letter query returns the nearby/recent list, not everything (a big Blueprint shouldn't flood the phone). Test: Task 5.
- An outline with a loop (A connected to B connected to A) shows "shown above" and stops. Test: Task 5.
- A recurring event whose occurrences move (new time) still shows the series' connections on the moved occurrence. Test: Task 4.

---

### Task 1: The new tables and moving existing data

**Files:**
- Modify: `stimworld/app/db.py` (migration 10; `migrate()` accepts a callable migration)
- Modify: `stimworld/app/main.py` or wherever `db.migrate()` is first called (backup before migrating past 9)
- Test: `stimworld/tests/test_connections_move.py`

**Interfaces:**
- Produces tables:
  - `meetings(id INTEGER PK, title TEXT NOT NULL, start TEXT, end TEXT, all_day INTEGER NOT NULL DEFAULT 0, calendar TEXT, event_key TEXT, series_key TEXT, done INTEGER NOT NULL DEFAULT 0, off_calendar INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`; `event_key` is one occurrence's agenda id, `series_key` set when it's "Every one".
  - `connections(id INTEGER PK, kind TEXT NOT NULL, a_kind TEXT NOT NULL, a_id INTEGER NOT NULL, b_kind TEXT NOT NULL, b_id INTEGER NOT NULL, ticked INTEGER NOT NULL DEFAULT 0, ticked_changed INTEGER NOT NULL DEFAULT 0, main INTEGER NOT NULL DEFAULT 0, auto_waiting INTEGER NOT NULL DEFAULT 0, lead_days INTEGER, origin TEXT, note TEXT, created_at TEXT NOT NULL, UNIQUE(kind, a_kind, a_id, b_kind, b_id))`, indexes on `(a_kind, a_id)` and `(b_kind, b_id)`.
- `a` is the old `item_id` / `from_id` / the task; `b` the old `target_id` / `to_id` / the place.
- Old `links` and `ties` tables are left in place, unused (dropped in a later release).

- [ ] **Step 1: Write the failing tests**

```python
def test_move_keeps_every_connection(tmp_path):
    # build a v9 database (Database(path).migrate(upto=9)) with: subtask, dependency (auto_waiting=1,
    # origin='asana'), linked, leads_to task, leads_to event (title, start, all_day, lead_days 2),
    # a tie of each kind (note on one), and two tasks with thing_id set
    # migrate to 10, then:
    assert count("connections") == 10   # 5 links (the event one becomes task→meeting) + 3 ties + 2 wheres
    assert one(kind="dependency")["origin"] == "asana" and one(kind="dependency")["auto_waiting"] == 1
    m = db.one("SELECT * FROM meetings"); assert (m["title"], m["start"]) == ("Dentist", "2027-01-14T10:30:00+11:00")
    assert one(kind="leads_to", b_kind="meeting")["lead_days"] == 2
    assert all(c["main"] == 1 for c in all_of(kind="where"))

def test_move_runs_once(tmp_path): # migrate twice: counts unchanged
def test_backup_is_made_before_the_move(tmp_path): # starting the app on a v9 db leaves stimworld.db.before-connections, a v9 copy
def test_move_stops_if_counts_differ(tmp_path, monkeypatch): # sabotage one insert: raises, user_version stays 9, links table intact
```

- [ ] **Step 2: Run** `cd stimworld && python -m pytest tests/test_connections_move.py -q` — expect FAIL (no migration 10; `migrate(upto=)` missing).
- [ ] **Step 3: Implement** migration 10 as a Python callable `def _move_to_connections(conn) -> None` in `db.py`: create tables, `INSERT … SELECT` from `links` (event rows: insert a meeting per distinct `event_key`, then a `leads_to` task→meeting row), from `ties`, and from `items.thing_id` (kind `where`, `main=1`); then compare expected vs inserted counts and `raise RuntimeError("Connections didn't move cleanly")` on a mismatch (the transaction rolls back); on success log `Moved N connections and M meetings`. `migrate(upto: int | None = None)` runs callables as well as SQL. Backup with `sqlite3` `.backup()` when `schema_version() < 10` and the file exists.
- [ ] **Step 4: Run** the new tests and the full suite — all pass (old code still reads the old tables, untouched).
- [ ] **Step 5: Commit** `"Connections: one list for everything, with existing links, ties and places moved in"`

### Task 2: `Connections`, and Links and the Blueprint on top of it

**Files:**
- Create: `stimworld/app/connections.py`
- Modify: `stimworld/app/links.py` (all SQL on `links` → `Connections`; public methods unchanged)
- Modify: `stimworld/app/register.py` (`tie`, `untie`, ties in `state()`, `set_where`, `delete`)
- Modify: `stimworld/app/work.py` (`delete` / `undo` keep connections; reads skip gone tasks)
- Test: `stimworld/tests/test_connections.py`; existing `test_links.py`, `test_register.py`, `test_asana.py` must pass unchanged

**Interfaces:**
- Produces `Connections(work)` on `work.connections`, with:
  - `add(kind: str, a: tuple[str, int], b: tuple[str, int], **fields) -> dict` (validates kinds/ends per Global Constraints; `connected` stored with the smaller `(kind, id)` first; returns the row; existing row returned unchanged except `origin`)
  - `remove(connection_id: int) -> dict` (returns the removed row)
  - `for_end(end: tuple[str, int], kinds: Iterable[str] | None = None) -> list[dict]` — both directions; each entry `{"id", "kind", "label", "side": "a"|"b", "other": {"kind", "id", "title", "status", "sub"}, "ticked", "main", "origin"}`; skips ends that are gone tasks or missing rows
  - `ends_info(ends: Iterable[tuple[str, int]]) -> dict[tuple[str, int], dict]` — title, status and a short `sub` ("Garage", "Not booked yet", "next Tue 7 Jan 9:00")
  - `drop_end(end: tuple[str, int]) -> int` — removes every connection of a thing or meeting
- `Links.for_items` keeps its exact output shape (existing UI depends on it), now built from `for_end`; leads_to to a meeting gives the same `event` dict as before.
- `Register.set_where(item_id, thing_id, main=True)` adds a `where` (or clears all wheres when `thing_id` is empty); the main one is copied to `items.thing_id`. `Register.set_main_where(item_id, thing_id)`.

- [ ] **Step 1: Write the failing tests** in `test_connections.py`

```python
def test_any_two_ends_connect_as_connected(engine): # task↔thing, thing↔meeting, task↔task; listed from both ends with label "Connected"
def test_kinds_refuse_wrong_ends(engine):           # where task→task, get thing→task, subtask task→thing -> LinkError "Those two can't be connected that way"
def test_connected_is_one_row_either_way(engine):    # add(a,b) then add(b,a): one row
def test_several_places_one_main(engine):           # set_where x, then add where y: thing_id == x; set_main_where y: thing_id == y; for_end lists both
def test_deleted_task_hides_and_undo_restores(engine): # thing↔task; delete task: thing's for_end empty; undo: back
def test_deleting_a_thing_drops_its_connections(engine)
```

- [ ] **Step 2: Run** `python -m pytest tests/test_connections.py -q` — FAIL (no module).
- [ ] **Step 3: Implement** `connections.py`, then move `Links` and `Register` onto it. Keep every existing error message text (tests assert them).
- [ ] **Step 4: Run** `python -m pytest -q` — all pass, including the untouched `test_links.py`, `test_register.py`, `test_asana.py`.
- [ ] **Step 5: Commit** `"Connections: tasks, places and things all read and write one list"`

### Task 3: Waiting across kinds, To get lists, Make a thing from this

**Files:**
- Modify: `stimworld/app/links.py` (dependency on thing/meeting), `stimworld/app/connections.py` (`tick`), `stimworld/app/register.py` (`thing_from_task`)
- Test: `stimworld/tests/test_to_get.py`

**Interfaces:**
- Consumes: `Connections.add/for_end` (Task 2).
- Produces:
  - `Links.add("dependency", item_id, end=("thing"|"meeting", id))` sets Waiting with `auto_waiting=0` (so nothing clears it); the item's Waiting reason names it.
  - `Connections.tick(connection_id: int, ticked: bool) -> dict` for `get` rows; returns `{"connection", "all_got": bool}` where `all_got` is true when the trip task has ≥1 `get` and none unticked.
  - `Register.thing_from_task(item_id: int) -> dict` (the new thing).
  - Item JSON gains `"to_get": [{connection, other, ticked}]` and `"all_got": bool`.

- [ ] **Step 1: Write the failing tests**

```python
def test_waiting_on_a_thing_stays_until_cleared_by_hand(engine): # depend on Primer: waiting; Primer owned: still waiting; set_waiting False: clear
def test_waiting_on_a_task_still_clears_itself(engine)            # regression of today's rule
def test_ticking_a_thing_makes_it_owned_and_untick_undoes(engine): # wishlist->owned->wishlist; an owned thing ticked/unticked stays owned
def test_ticking_a_task_completes_it(engine)                     # and untick reopens; the task stays a task
def test_all_got_when_nothing_left_unticked(engine):              # 2 gets: tick 1 -> False; tick 2 -> True; trip still open
def test_removing_the_last_unticked_entry_gives_all_got(engine)
def test_make_a_thing_from_a_task(engine): # "Buy screws", notes "8g x 30", main place Garage -> thing Buy screws, wishlist, notes, parent Garage; Connected; task unchanged
```

- [ ] **Step 2: Run** `python -m pytest tests/test_to_get.py -q` — FAIL.
- [ ] **Step 3: Implement.** Store on the `get` row whether ticking changed the thing's status (`ticked_changed`), so unticking only reverts what it changed.
- [ ] **Step 4: Run** `python -m pytest -q` — all pass.
- [ ] **Step 5: Commit** `"To get lists, waiting on things and meetings, and Make a thing from this"`

### Task 4: Meetings, unbooked and recurring

**Files:**
- Create: `stimworld/app/meetings.py`
- Modify: `stimworld/app/agenda.py` (series key on each event; daily 90-day read for remembered meetings), `stimworld/app/links.py` (leads_to a meeting/series plans before the next occurrence)
- Test: `stimworld/tests/test_meetings.py`

**Interfaces:**
- Produces `Meetings(work, agenda)` on `engine.meetings`:
  - `create(title: str, every: bool = False) -> dict` (unbooked)
  - `for_event(event: dict, every: bool) -> dict` — find or make the meeting for one occurrence (`event_key = event["id"]`) or its series (`series_key`)
  - `series_key(event: dict) -> str` per Global Constraints
  - `refresh(events: list[dict]) -> None` — update matched meetings' times, set `off_calendar` for matched ones missing within the window, and compute suggestions
  - `suggestions(meeting_id: int) -> list[dict]` — events whose title shares a word of 4+ letters (case-insensitive, ignoring "appointment", "meeting", "call", "with") with an unbooked meeting's title
  - `match(meeting_id: int, event: dict, every: bool) -> dict`
  - `occurrence_connections(event: dict) -> list[dict]` — the occurrence's own plus its series'
- Agenda events gain `"series": <series_key>` and `"meeting": <meeting id or None>`.

- [ ] **Step 1: Write the failing tests**

```python
def test_unbooked_meeting_is_kept_and_shows_not_booked(engine)
def test_match_suggested_by_a_shared_word(engine):   # "Dermatologist appointment" vs event "Dermatology – Dr Lee": suggested; vs "Team meeting": not
def test_every_one_shows_on_each_occurrence(engine):  # two occurrences, same uid: a task connected to the series appears on both
def test_moved_occurrence_keeps_the_series(engine):   # same uid, new start: still connected
def test_this_one_only_shows_on_that_occurrence(engine)
def test_leads_to_a_series_plans_before_the_next_one_once(engine) # lead 1 day: planned the day before the next occurrence; later occurrences don't replan
def test_matched_meeting_off_the_calendar_is_marked(engine)
def test_no_uid_series_falls_back_to_title(engine)
```

- [ ] **Step 2: Run** `python -m pytest tests/test_meetings.py -q` — FAIL.
- [ ] **Step 3: Implement.** The daily 90-day read runs only when at least one meeting row exists.
- [ ] **Step 4: Run** `python -m pytest -q` — all pass.
- [ ] **Step 5: Commit** `"Meetings are remembered, can be unbooked, and can be a whole series"`

### Task 5: API for Connect search and the outline

**Files:**
- Modify: `stimworld/app/api.py`, `stimworld/app/connections.py` (`search`, `outline`)
- Modify: `stimworld/tests/test_access.py` (note row)
- Test: `stimworld/tests/test_connect_api.py`

**Interfaces:**
- Produces endpoints:
  - `POST /api/connections` `{kind?, a: {kind, id}, b: {kind, id} | {new: "task"|"thing"|"meeting", title, every?}}` → `{"connection", "created"?}`; `kind` defaults to `connected`
  - `DELETE /api/connections/{id}`; `PATCH /api/connections/{id}` `{kind?, ticked?, main?}`
  - `GET /api/connect/search?from=task:12&q=prim` → `{"results": [{kind, id, title, sub}], "create": [{new, title}]}`; max 20 results; ranking: near (same main place / parent / already 1 step away) then updated in the last 30 days then the rest; `q` shorter than 2 characters returns near + recent only
  - `GET /api/outline/{kind}/{id}` → `{"top": end_info, "groups": [{"kind", "label", "count", "rows": [{end, connection, inside: int}]}]}`; contents (subtasks; for a thing its children) first. One level per call; the client asks again to open a row, passing `seen=task:1,thing:4` so already-open ends come back as `{"shown_above": true}`
  - `POST /api/things/from-task/{item_id}`; `POST /api/meetings` `{title, every}`; `POST /api/meetings/{id}/match` `{event_id, every}`
- In `test_access.py`, add the row comment: `# Connections: every read goes through Connections.for_end/outline/search; step 3 adds account rows here.`

- [ ] **Step 1: Write the failing tests**

```python
def test_search_finds_tasks_things_and_meetings(client)
def test_search_offers_to_create_when_nothing_fits(client)  # q "Trip to Bunnings": create rows for task, thing, meeting with that title
def test_short_query_gives_near_and_recent_only(client)     # 200 things, q "" -> ≤ 20, the room-mates of the task's place first
def test_create_and_connect_in_one_call(client)              # b {new: "thing", title: "Primer"} kind get -> thing on wishlist, connected
def test_outline_groups_with_counts_and_inside(client)
def test_outline_loop_says_shown_above(client)
```

- [ ] **Step 2: Run** `python -m pytest tests/test_connect_api.py -q` — FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `python -m pytest -q` — all pass.
- [ ] **Step 5: Commit** `"Connect search and the outline, over the API"`

### Task 6: Screens: Connect, the outline, To get, meetings

**Files:**
- Modify: `stimworld/app/static/app.js` (`openConnect` → one search box with kind chooser and create rows; `openMap` → `openOutline(kind, id)`; task panel Connections section and To get checklist with the "All got. Complete the trip?" bar; thing card's tasks; new `openMeeting(id)` panel with "Not booked yet", suggestions and "Is this it?"; "Make a thing from this" in the task panel menu; "This one / Every one" choice when connecting a recurring event)
- Modify: `stimworld/app/static/app.css`
- Test: `browser_tests/test_connections.py`; add `outline` and `meeting` to `browser_tests/test_views.py` views

**Interfaces:**
- Consumes: Task 5 endpoints; item JSON `to_get`, `all_got` (Task 3); agenda `series`, `meeting` (Task 4).

- [ ] **Step 1: Write the failing browser checks**

```python
def test_trip_flow(server, page_at):  # phone: new task "Trip to Bunnings"; Connect → "Primer" → create thing (To get); tick it:
    # Primer is Owned (API), "All got. Complete the trip?" visible; tap it: trip done
def test_connect_from_a_task_creates_the_trip(server, page_at) # on "Paint the fence": Connect, kind Get on, "Trip to Mitre 10" → new task with the fence's primer on it
def test_outline_opens_a_level_at_a_time(server, page_at)      # Clear skin → Waiting on → Dermatologist appointment (Not booked yet) → its Connected
def test_every_one_on_a_recurring_meeting(server, page_at)     # stand-in HA serves two occurrences with one uid; connect "Every one"; both show the task
@pytest.mark.parametrize("width", ["phone", "desktop"])
def test_outline_and_connect_are_clean(server, page_at, width) # check_page on both screens
```
Extend the stand-in HA in `conftest.py` with a weekly "Stand-up" (same `uid`, two `recurrence_id`s).

- [ ] **Step 2: Run** `cd browser_tests && python -m pytest -q test_connections.py` — FAIL.
- [ ] **Step 3: Implement.** Outline rows are buttons ≥ 44 px tall; the outline replaces the task map entry points (the map button and Shift+M).
- [ ] **Step 4: Run** `python -m pytest -q` in `browser_tests/` and in `stimworld/` — all pass.
- [ ] **Step 5: Commit** `"Connect, the outline, To get lists and meetings on screen"`

### Task 7: Release 0.31.0

**Files:**
- Modify: `stimworld/config.yaml`, `stimworld/app/__init__.py` (0.31.0), `stimworld/CHANGELOG.md`, `stimworld/DOCS.md` (Connections section)

- [ ] **Step 1: Write** the changelog (what Matthew will see: one Connect box, the outline instead of the map, To get lists, Make a thing from this, meetings remembered, unbooked and recurring, existing connections moved and backed up to `stimworld.db.before-connections`) and the DOCS section.
- [ ] **Step 2: Push**, watch the build to green, `check_updates` and `update` `46bb3d1f_stimworld`, confirm 0.31.0 running, and read the app log for the move's success line.
