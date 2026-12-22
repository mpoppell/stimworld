# Connections for everything: design

Agreed with Matthew on 22 December 2026. Step 2 of the plan in the roadmap doc
("Stimworld roadmap: what ClickUp, Jira, Asana and Airtable do", Plan section).
Step 1 (testing foundations, 0.30.0) is released; step 3 (access rules) and step 4 (Wellbeing
merge) build on this.

## Intent

Matthew wants every task, place, thing, person and meeting to be able to connect to any
other, with connecting made easy from wherever he is, and one view that shows those
connections in an organised way. His examples:

- **Trip to Bunnings.** He opens the trip task and adds the things to buy, then connects each
  thing to the tasks it's for. Or, working on a task, he realises he needs something: he adds
  the thing on the task and connects it to the Bunnings trip, creating the trip there and then
  if it doesn't exist. The trip's things are ticked off one by one at the shop. Tasks that
  need a thing wait until it's bought.
- **Clear skin.** A doctor's appointment has a "Clear skin" task attached, with skin
  medications attached to that, a "Talk about seeing a dermatologist" subtask for the doctor,
  and a dermatologist appointment connected as a dependency. That appointment may not be
  booked yet. Whatever the dermatologist then prescribes or asks for shows up under the
  overarching "Clear skin" task.
- Seeing what tasks are connected to a thing or room, what things are in a room, and what
  things are in a thing.

Why now: step 3 decides what each Home Assistant account can see as "the task and what it
directly touches". That rule needs one place where every connection lives.

## Goals

1. Any task, place, thing, person or meeting can connect to any other.
2. **Connected** is the default kind; other kinds exist where they change behaviour.
3. Connecting is one search box on anything, which can create a task, thing or meeting on the
   spot.
4. A connections view (an outline) shows what's inside something and what it connects to,
   grouped by kind, opened a level at a time, with a big task rolling up everything beneath
   it. It replaces the task map.
5. A task can wait on a task, thing or meeting. Waiting on a task clears itself as today;
   waiting on a thing or meeting is cleared by hand for now.
6. Meetings are remembered once connected, including ones not booked yet.
7. Everything already connected keeps working: subtasks, dependencies, leads-to, linked
   tasks, the Blueprint ties, a task's place, and Asana mirroring.

## Non-goals

- Projects (Matthew: ignore for now).
- Who can see what (step 3). This step only makes it answerable in one place.
- Medications as their own kind, and anything health-specific (step 4, Wellbeing merge). Until
  then a medication can be an ordinary thing.
- Redesigning the Blueprint table for phones (roadmap item 20).

## Anti-goals

- Losing or doubling any existing connection when the data moves.
- An Asana subtask or dependency that stops mirroring, or one that mirrors twice.
- Connecting taking more taps than it does today.
- A view that shows everything at once: it opens level by level.

## Approaches considered

- **One connections list for everything (chosen by Matthew).** Every connection is one entry
  naming what's at each end (a task, a thing, or a meeting) and its kind. Today's task links,
  Blueprint ties and a task's single "where" move into it. Meetings get a small list of their
  own. One place to read for the view, the Connect search and step 3's access rule; costs one
  careful data move, and deletes must clear connections in code (the database can't cascade
  across kinds).
- Keep today's lists and add one for connections across kinds: less change now, but every view
  and every access rule would read three places and merge them.
- Make places, things and meetings kinds of task: dropped. Things have their own details, and
  tasks carry Asana and Home Assistant syncing that would get in the way.

## Design

### The ends

A connection joins two **ends**. An end is one of:

- a **task** (an item; Stimworld's own, Asana, Home Assistant list, Gmail, Outlook);
- a **thing**, which already covers homes, floors, rooms, zones, outside, places, people,
  things, plants and groups (the Blueprint);
- a **meeting** (new, below).

### Kinds

| Kind | Reads | Ends | Behaviour |
|---|---|---|---|
| connected | "Connected" | any ↔ any | none; the default |
| dependency | "Waiting on" / "Needed for" | task → task, thing or meeting | the dependent task waits (below) |
| subtask | "Part of" / "Subtasks" | task → task | one parent; the tree; Asana mirrors it |
| leads_to | "Leads to" | task → task or meeting | plans the task a few days before a meeting, as today |
| where | "Where" / "Here" | task or meeting → thing | where it happens; a task can now have several |
| get | "To get" / "Get on" | task → thing or task | a shopping list on the task (below) |
| connects_via, member_of, lent_to | as in the Blueprint today | thing → thing | as today |

"Inside" stays as it is: things are in things by their parent, and subtasks are the task
tree. Neither moves into the list as a separate entry (subtask does, because it already lives
in the task links and Asana mirrors it).

A dependency's waiting end is always a task. What it waits on can be any end.

### Waiting, for a dependency

- On a task: as today. The dependent task is Waiting while the other is open, and Waiting comes
  off (with the phone notice) once everything it waits on is done. Reopening puts it back.
- On a thing or a meeting: the dependent task is marked Waiting when the connection is made, and
  that's all. Nothing takes Waiting off by itself; Matthew clears it by hand, as he can today.
  (Matthew's decision, for now.) The Waiting reason line still names it ("Waiting on Primer").

### Shopping trips (the "get" kind)

- Any task can have things or tasks to get. A task with at least one gets a **To get**
  checklist in its panel, showing each entry and what it's for (its own connected or
  needed-for tasks).
- Ticking a thing marks it got: the connection is ticked, and a wish-list thing becomes Owned.
  Unticking undoes both.
- A task on the list ("Buy screws") stays a task: ticking it completes it, unticking reopens it.
  (Matthew's decision.)
- **Make a thing from this**, on any task (in its panel and on its row in the list), copies it
  as a new thing on the Wish list: the task's title as the thing's name, its notes as the
  thing's notes, its main place as the thing's place. The task stays as it was, and the two are
  Connected. Matthew sets the thing to Owned himself. (Matthew's decision; the copied fields are
  Claude's call.)
- Nothing finishes on its own (Matthew's decision). When the last thing on a task's list is
  ticked (or the rest removed), the task asks "All got. Complete the trip?" with one tap to
  complete it. This is the same for every task, so there's no separate "trip" setting.
- Adding a thing to get that isn't in the Blueprint yet creates it on the Wish list, with no
  place.

### Meetings

- A meeting is remembered once something connects to it: title, start and end (may be empty
  while unbooked), and the calendar event it matches, if any.
- **Unbooked:** created from Connect by name ("Dermatologist appointment"). It shows as
  "Not booked yet".
- **Reading ahead:** for unbooked and matched meetings only, the chosen calendars are read
  90 days ahead once a day (the agenda itself still reads this week and next). (Claude's call.)
- **Matching:** when a calendar event appears whose title shares a meaningful word with an
  unbooked meeting, the meeting offers "Is this it? Tue 14 Jan, 10:30, Dermatology" with one tap
  to match. Matched meetings follow the calendar event's time. (Claude's call: suggest, don't
  match on its own, since titles like "Appointment" are common.)
- A matched event that's gone from the calendar within the 90 days read keeps its last-known
  time, marked "No longer on your calendar". One further out than that just keeps its time.
- Today's leads-to links to events become meetings, matched to their event.

### Recurring meetings (Matthew's decision)

- Connecting to an event that repeats asks **This one** or **Every one**.
- **Every one** connects to the series: the connection shows on every occurrence, past and
  future, and the series shows as "Weekly stand-up · next Tue 7 Jan 9:00" in the outline and in
  Connect's results.
- A series is known by its calendar and the event's id without its occurrence, so it follows a
  change of time or title. (Claude's call; where a calendar gives no id, by its title.)
- An unbooked meeting can be a series too ("Fortnightly physio"), matched like any other.
- Leads to a series plans the task before the next occurrence only, once; it doesn't repeat the
  task. (Claude's call: repeating tasks are their own feature.)
- One occurrence of a series can still have its own connections ("This one"), shown with the
  series' under it.

### Rolling up

(Claude's call.) Rolling up is the outline itself, not a separate combined list: any row can be
opened a level at a time, so whatever is added to the dermatologist appointment shows under
"Clear skin" when the appointment row is opened. Each group shows a count, and a closed row shows
how many connections it has inside ("3 inside"), so nothing beneath is hidden from view. A row
never lists the item it was opened from (no walking back up), and an item already open higher
up shows as "shown above" (so loops end). There is no gathered "everything beneath" list, so a
Connected entry pulls in nothing until it's opened.

### Connect (one search box)

On a task, thing or meeting, **Connect** opens one search box:

- It searches tasks, things (with their place, "Drill · Garage") and meetings together, most
  likely first: ones already near this one (same place, same parent), then recent, then
  everything else.
- Picking a result connects it as **Connected**. A small kind chooser beside the box (Connected,
  Waiting on, To get, Where, Part of, Leads to, and the thing ties) changes that before or after.
- When nothing fits, the last rows offer to create it: "New task 'Trip to Bunnings'", "New thing
  'Primer' (wish list)", "New meeting 'Dermatologist appointment'". Creating connects at once.
- Quick add keeps its `> Parent` form for subtasks.

### The connections view (outline)

Replaces the task map, opened from any task, thing or meeting.

```
Clear skin                                         task · open
  Subtasks (1)
    ▸ Talk about seeing a dermatologist            task
  Waiting on (1)
    ▾ Dermatologist appointment                    meeting · not booked yet
        Connected (2)
          Doxycycline                              thing
          Use the new cleanser twice a day         task
  Connected (2)
    Doctor's appointment, Thu 9 Jan 9:15           meeting
    Skin cream                                     thing · Bathroom
```

- The item at the top; under it, its contents (subtasks, or for a place, what's in it), then
  its connections grouped by kind, each group with a count.
- Each row opens a level (▸/▾). Tapping its name opens that task, thing or meeting.
- Phone first: one column, rows at least 44 px, no sideways scrolling.

### Where connections show elsewhere

- Task panel: a Connections section listing each group briefly, with Connect and "Show all"
  (the outline). The existing Waiting reason line names a thing or meeting too ("Waiting on
  Primer").
- Thing card: tasks connected to it or happening there, alongside today's ties.
- Meeting panel (new, small): title, time or "Not booked yet", the match suggestion, its
  connections, Connect.

### Moving existing data

- One database step moves task links (keeping Asana origin and the auto-Waiting flag), Blueprint
  ties and each task's place into the connections list; leads-to events become meetings.
- The database is copied beside itself first (`stimworld.db.before-connections`).
- The step checks that the count of entries in equals the count out, and stops (leaving the
  old tables) if not.

### Deleting

(Claude's call.) Deleting a task can be undone for 10 minutes, so its connections are kept and
hidden while it's deleted, and come back with it on Undo; they're removed when the deleted task is
cleared for good. Deleting a thing or meeting has no undo, so its connections go with it. A thing
marked Gone keeps them.

### One main place

(Claude's call.) A task can be in several places, but the first one stays its main place, and
everything that uses a single place today (rules, the floor map rings, the Blueprint's task
counts, quick add's place) keeps using the main place. Changing which is main is a choice in
the task panel's Where group.

### Asana

Subtasks and dependencies between two Asana tasks mirror to Asana as today. A dependency on a
thing or meeting stays in Stimworld.

### Testing and privacy QA (standing rule)

- Unit tests for each kind's rules, series connections showing on every occurrence, Make a
  thing from this, Waiting across kinds, the trip's "All got" prompt, meeting
  matching, rollup loops, the data move (counts and a sample of each old kind), and deletes.
- Browser checks: the outline and Connect at phone and desktop width, plus a flow that makes a
  trip, adds a new thing to get, ticks it, sees the thing Owned and "All got", and completes it.
- Privacy: this step adds no accounts, but every connection is read through one function, so
  step 3 can test what each account sees in one place. Its test file (`test_access.py`) gets a
  note row saying so.

## Left to the builder

Table and column names; how the outline's levels load (all at once or as opened); the exact
word-match rule for meeting suggestions; the release number (0.31.0 suggested) and whether the
data move ships in the same release as the new screens.
