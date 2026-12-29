# Stimworld

Home and work tasks in one place, with a Home / Work / Both switch, a pomodoro timer and your Home Assistant to-do lists.

## First run

1. Start the app with **Show in sidebar** on, then open **Stimworld** in the sidebar.
2. Home Assistant shows a notification once the companion integration is in place. Restart Home Assistant, then add **Stimworld** in **Settings → Devices & services**. One click; there's nothing to type.
3. **Today** shows a **Get Stimworld set up** checklist. Each item walks you through it: your phone for notifications, your to-do lists, Gmail, Asana and a first pomodoro. Everything is also in **Settings → Connections**.

Step-by-step instructions for every connection, and fixes for common problems, are in the README on GitHub: github.com/mpoppell/stimworld.

## Light and dark

Stimworld follows Home Assistant's light or dark theme. To choose one yourself, use the sun or moon button at the top right, press D, or go to **Settings → Appearance**. The choice is saved for each browser, so your phone and your desktop can differ.

**Settings → Appearance** also has **Text size** (Smaller, Default, Larger, Largest) and **Spacing** (Compact, Comfortable, Roomy). It also has a **colour** for each of Home, Work and Both: Stimworld makes a whole light and dark palette from each. **Same colour everywhere** gives every mode the Both colour. These go with your Home Assistant account, so every device you use matches. Each person in the house has their own.

## Home, Work and Both

The switch at the top decides what every view shows. A task belongs to Home or Work through its streams; a task in a Home stream and a Work stream shows on both sides.

**Auto** works it out:

| Where you are | When | Shows |
| --- | --- | --- |
| At your work zone | Any time | Work |
| At home | Working hours on a working day | Both (change this under "Working from home shows") |
| Somewhere else | Working hours on a working day | Work |
| Anywhere but work | Evenings, weekends, public holidays | Home |

Picking Home, Work or Both yourself lasts until auto would next change: choose Home at 4:30pm on a WFH day and it stays Home, and at 5pm auto agrees anyway. The dot beside the switch says how it was chosen: hollow for auto, filled when you picked it. Click it for the reason, and **Back to auto** to return straight away.

## Finding your way

Stimworld keeps detail tucked away until you want it:

- **Filter and sort**, beside search, opens the filters (All open, Focus, Waiting…) and the order (My order, Priority, Updated, Due). While a filter or order is on, the button says which, and **Show all, my order** resets both.
- In an open task, the reminder, link, Asana fields, time logged and history are under **More details**. The line beside it says what's in there.
- In **Settings**, each card shows a one-line summary; click it to open. Connections is always open at the top.
- Rows say only what helps you choose: importance, when it's planned or due, its status and stream as words, and "Untouched 3 weeks" for an Asana task nobody has changed in two weeks or more.
- In **Streams**, streams with nothing open shrink to a line underneath ("Nothing open in …"). They still take a dragged task, and **+** adds one.
- **Ctrl+K** (⌘K on a Mac) finds a task and opens it, goes to a view, switches Home or Work, starts a pomodoro, plans the day, or adds what you typed as a task. Arrow keys move, Enter chooses.

## Planning the day

**Plan the day**, at the top of the Schedule on Today (or **Plan this day** in a day of the Week), shows your day: your meetings down the left, your tasks with a time down the right, and the free gaps between them. The hours are your working hours on a work day (8 am to 9 pm otherwise), stretched to fit any meeting outside them; today starts from now.

- **Drag** a task from **To fit in** onto the day, or **tap it, then tap a time** (or a gap). Drag a task already on the day to move it, or press **×** to take its time off. With the keyboard: tab to it, then ↑ ↓ move it 15 minutes, Delete takes the time off.
- **Fill the gaps** puts the tasks planned for the day into the first gaps they fit, in your order. **Clear the plan** takes every time off (they stay planned for the day).
- **How long**: each task's length is its estimate. Change it in the list. Without one set here, it's the Asana task's Estimated time (minutes; 12 or less is read as hours), else its Effort (Very low 15 min, Low 30, Medium 1 h, High 2 h, Very high 3 h), else a guess of 30 minutes, shown with a "?".
- The line at the top says how much is free, how much is planned and what's to spare (or how much more than fits). A task that overlaps a meeting turns red.

Tasks with a time sit in the Schedule among your meetings, and their rows say "10:15 AM, 1h 30m". When one's time comes, **Start** begins a pomodoro on it.

## On a phone

Stimworld lays itself out for a phone's screen:

- **One slim bar** at the top: a chip saying Home, Work or Both (tap it to change, see why, or go back to auto), search (the same box as Ctrl+K: find a task, or **Search and filter the list**), and the pomodoro. It slides away as you scroll down and back as you scroll up. The add box opens with **+**.
- **Swipe a task right to complete it** (or restore a done one), **left to plan it**: Today, At a time today, Tomorrow, Next week, No day, or pick a day. A short swipe springs back. **Press and hold** a task to pick it up and drag it.
- **An open task rises from the bottom**, half the screen to start: title, then Complete, Pomodoro and Plan, then the markers in one sliding row. Drag its top up for all of it, or down to close. Streams show the ones it's in, with **Change** for the rest.
- **Week** shows one day at a time under a strip of days with their task counts. Tap a day, or swipe across it for the next. Holding a task and dragging it onto a day in the strip plans it there.
- **Streams** fold to their headers; tap one to open it.
- The bottom bar has **Plan** (your day) in place of Wall. Wall is still in Ctrl+K and on bigger screens.

## Adding tasks

Type in the box under the tabs and press Enter.

- `#name` puts it in a stream (part of the name is enough: `#homeproj`). Several are fine.
- `!` makes it high importance, `!!` critical, `!low` low.
- `today`, `tomorrow` or a weekday at the end plans it for that day.
- `> name` at the end makes it a subtask of that task: `Sign the contract > solar` goes under "Solar and battery install". If no open task matches, Stimworld starts one with that name.
- Tasks added on the Today view are planned for today unless you say otherwise.
- **Add from unplanned**, under Today, lists tasks with no day or week yet. Use the add button on one to plan it for today.
- Today's order: Focus, then your schedule, then the rest of today. **Coming up this week** shows tasks planned or due in the next six days.
- Without a stream, a task goes to the default stream for the side you're on. In Both, choose Home or Work beside the box.

Right-click a stream, or press its **+**, to start a task in that stream.

## Working with tasks

Click a task to open its sheet. Ctrl or Cmd + click opens its link instead. A link can be a web address (http or https), an email address (mailto:) or a phone number (tel:); anything else is refused.

- **Focus** marks it as one of today's chosen tasks (and plans it for today). Focus clears itself overnight.
- **In progress**, **Waiting**, **Watching** and **Ongoing** stay until you turn them off. The coloured edge of each row shows the most important one.
- **Complete** clears the markers. **Restore** brings it and its markers back.
- Unfinished work stays on its day and shows **Carried over ×N**, counting working days.
- Drag a task by its handle (⠿) to set the order you want to work in, in any list: Today, Streams or the wall view. On a phone, use the handle; with a mouse, you can drag the task itself. Esc while dragging puts it back. Or select a task and press Alt + ↑ or ↓. The order is shared, so a task moved up on Today is also higher in its stream.
- Drag a task into another list to change it. On Today: **Focus** makes it a focus task, **Today** plans it for today, **Done today** completes it, and **Coming up this week** plans it for the day of the task you drop it beside. On Streams: dropping it in another stream moves it there, keeping any other streams it's in.
- **Remind me on my phone at** sends a notification with **Done** and **In an hour** buttons.

## Connections

Any task, place, thing, person or meeting can connect to any other. **Connected** is the usual way; the others do something:

- **Subtasks** and **Part of**: smaller tasks that are part of a bigger one, like in Asana. A subtask has one parent. The parent's row shows "2 of 5 subtasks", and when you tick off the last one Stimworld offers to complete the parent too.
- **Waiting on**: a task waits on a task, a thing or a meeting, and is marked **Waiting**. Waiting on a task comes off by itself when that task is done (your phone says it's **Ready to start**), and comes back if it's opened again. Waiting on a thing or a meeting stays until you take it off.
- **To get**: a task's list of things (or tasks) to get, like a trip to Bunnings. Tick each one off at the shop: a thing on the wish list becomes Owned, a task is completed. When everything's ticked, the task asks **All got. Complete the trip?** Nothing finishes on its own.
- **Where**: where a task or meeting happens. A task can be in several places; the first is its main place, used by rules, the floor map and the Blueprint's counts.
- **Leads to**: what a task builds up to, another task or a meeting. Leading to a meeting plans the task on the day, 1 day, 2 days or a week before, unless it's already planned. For a series, it's planned before the next one only.
- In the Blueprint, a thing can also **connect via** another (a bulb through a hub), be a **member of** a group, or be **lent to** someone.

**Connect** is one search box on a task, a thing (on its Blueprint card) or a meeting. Choose how they're connected with the buttons above it, then search tasks, things and meetings together. The nearest come first: what's in the same place, then what's changed lately. If nothing fits, make it there: a new task, a new thing (on the wish list), or a new meeting. From a thing, **Get on** puts it on a trip, and can make the trip.

Other ways to connect tasks:

- **Drag one task onto another and hold** for a moment. The one underneath lights up; let go and choose how they're connected. (Dragging over the top or bottom edge of a task still reorders.)
- In the add box, end with `> name` to make a subtask.
- **Make a thing** in a task's Connections copies it into the Blueprint as a thing on the wish list ("Buy screws"), connected to the task. The task stays as it was.

**Show all** opens the outline: what's inside something, then everything connected to it, grouped and counted. Open a row to see its own connections, a level at a time; a closed row says how many it has inside.

### Meetings

A meeting is remembered once something connects to it. Tap a meeting in the schedule to see what's connected to it. For one that repeats, **Connect to this one** is just this occasion, and **Connect to every one** is the whole series: it shows on every occasion, and the series shows when the next one is.

A meeting can also be **not booked yet** ("Dermatologist appointment"): make it from Connect. Stimworld reads your calendars 90 days ahead once a day, and when an event looks like it ("Dermatology – Dr Lee") the meeting asks **Is this it?** Tap it to match them. A matched meeting follows the event's time, and says so if it's no longer on your calendar.

Your connections from before 0.31.0 moved into the one list when you updated; a copy of the database from before the move is kept as `stimworld.db.before-connections` in the app's data folder.

## Pomodoro and timer

**Pomodoro** in the top bar, or the ▶ on any task, starts 25 minutes of focus. When it ends, the break starts by itself and your phone is told. When the break ends, the next round waits for you: press **Start focus** on the phone or in the app. Every 4th break is a long one. All the lengths are in Settings.

When a meeting on a Work calendar starts during a focus round, the round pauses until it ends (meetings back to back count as one), and the next round won't start by itself during one. When it's over, your phone asks whether to go on. Press **Keep going** to carry on through a meeting. Switch it off in Settings → Pomodoro.

The clock icon next to Start pomodoro starts a plain timer that counts up. Only one timer runs at a time; starting another stops the first. Time is logged against the task from plain timers and focus rounds.

## To-do lists

A stream linked to a Home Assistant to-do list stays in step with it both ways: add, rename, tick off or delete on either side. Lists are read every five minutes and straight away when Home Assistant says one changed. If Home Assistant can't be reached, changes made here wait and are sent later.

The shopping list can't hold notes or due dates, so those stay in Stimworld.

Items an app put on a list, such as Wellbeing's doses and refill reminders, say "From Wellbeing", link to the app (the arrow on the row), and have a **×** to close them. Closing a dose tells Wellbeing it was skipped; closing a refill or script reminder keeps it off the list until things change. Ticking one off still means done (a dose taken).

## Email

**Gmail.** Star an email and it becomes a task. Tick the task off and the email is unstarred and archived; restore the task and it's starred again. Delete or archive the task and the email is just unstarred. Unstar in Gmail and the task comes off your lists. Only the subject, sender, date and a link are read, never the email itself.

To set it up (about 5 minutes, no password), use **Settings → Connections → Gmail → Set up**, which walks you through it. In short:

1. Press **Copy script**.
2. Open script.google.com/create, signed in to the Google account you want. Replace everything there with the script, name the project Stimworld, and save.
3. **Deploy → New deployment**, gear → **Web app**. Execute as: **Me**. Who has access: **Anyone**. Deploy, and allow access. Google says it hasn't verified the app, because it's your own script: choose **Advanced → Go to Stimworld**. If Google never asked, pick **authorize** next to **Run** in the editor and press **Run**.
4. Copy the web app URL, paste it into Stimworld, and press **Connect**.

The script only answers Stimworld, which knows the key written into it. If you ever paste the script again, deploy a new version (Deploy → Manage deployments → edit → New version) so the address stays the same.

Prefer an app password? Put **gmail_address** and **gmail_app_password** in the app's Configuration in Home Assistant instead (myaccount.google.com/apppasswords). The script wins when both are set.

**Outlook.** Flagged Outlook emails can be sent in with the `stimworld.import_email` action: `id` (the email's id, so it's never added twice), `subject`, `sender`, `received`, `link` and `flagged` (false takes the task off your lists).

## Asana

Use **Settings → Connections → Asana → Set up**: make a token in Asana (app.asana.com/0/my-apps → Create new token), paste it into Stimworld, tick the fields you decide by and put them in order (Stimworld suggests them), choose what comes in while watching the count, and bring them in. Nothing is imported until you do.

What comes in: open tasks assigned to you that none of your fields leaves out (*Never*), and that a field brings in (*Always*, or a number past your limit), changed recently, are due soon, or are tagged `stimworld` in Asana. They're ordered by your fields: the first sorts, the next settles ties, then most recently changed and due date. Up to your limit. Add, untick, reorder or remove fields any time in Settings → Asana.

**Subtasks and dependencies.** Your subtasks of a task that comes in come with it, as its subtasks here (in its stream, just under it), so its row shows "1 of 3 subtasks". Only subtasks assigned to you: Asana doesn't share the rest. Where Asana says one task depends on another and both are here, it's a dependency here too: Waiting until the other is done, then "Ready to start". Tasks in the way are shown here, not just linked:

- **Yours**: an open task of yours that one of these depends on (or that depends on one of them) comes in too, even outside your slice and limit, just under the task it's in the way of.
- **Someone else's**: read from Asana every 15 minutes and shown in the open task under Depends on (or Needed before): who has it, when it's due and its status. Tap it for its project and its Notes / Next Steps. The row says "Depends on Legal review (Rachel Ng)". They never come in as tasks of yours. Connections that are in Asana are marked **Asana**.

They match both ways:

- Make one Asana task a subtask of another here (Connect, drag and hold, or `> name` in the add box) and it's moved under that task in Asana. Add a subtask of your own to an Asana task (**Add a subtask**, or `New thing > asana task`) and it's made in Asana as a subtask assigned to you, and from then on is that Asana task.
- A dependency between two Asana tasks made here is set in Asana.
- Removing one asks first, then does the same in Asana. A subtask taken out of its parent stays in Asana as a task of its own.
- Asana is changed first: if it says no, nothing changes here and the snackbar says why.

Connections to tasks that aren't from Asana (your own, a to-do list, an email) stay in Stimworld.

**Notes.** Text fields called Notes or Next steps (yours is **Notes / Next Steps**) show in the open task, under its own notes. **Edit** changes it, and **Sync to Asana** at the bottom of the task (or Ctrl+S) sends your edits there, along with a changed title; until then they're marked as waiting; a task with none yet has **Add Notes / Next Steps**. Choose other text fields, or each task's description too, in **Settings → Asana → Notes to read on tasks**. Changes made in Asana come in within 5 minutes.

**What goes back to Asana:** completing or restoring a task or subtask, subtasks and dependencies between Asana tasks, and the notes fields. Titles, due dates, markers, importance and your own Notes box stay in Stimworld. Changes in Asana come in within 5 minutes (everything is read again every hour, or with **Read Asana again**). Deleting or archiving an Asana task here only hides it here. Turning Asana off takes its tasks off your lists.

## Order

Beside the filters: **My order** (drag tasks to arrange them), **Priority** (the order your Asana fields give), **Updated** (most recently changed) or **Due**.

## In Home Assistant

| Entity | What it is |
| --- | --- |
| `sensor.stimworld_context` | home, work or both, with `mode`, `reason` and more as attributes |
| `select.stimworld_show` | Auto, Home, Work or Both |
| `sensor.stimworld_timer` | idle, focus, short_break, long_break, running, paused or waiting |
| `sensor.stimworld_timer_ends` | when the current round or break ends |
| `sensor.stimworld_home_tasks_today`, `..._work_tasks_today` | tasks left today |
| `sensor.stimworld_time_logged_today` | minutes logged today |
| `todo.stimworld_home_tasks`, `todo.stimworld_work_tasks` | the tasks, as to-do lists |
| `button.stimworld_start_pomodoro` and friends | timer controls |

Assist can use the to-do lists: "Add call the plumber to Home tasks". Give them shorter aliases in the entity settings if you like.

### Talking to Stimworld

Say these to Assist, with or without an AI assistant:

- "What's next?" / "What should I do now?"
- "Complete the bins" / "Tick off the bins" / "I've finished the bins" / "The bins are done"
- "Plan the gutters for Saturday" / "Move the gutters to tomorrow at 10" / "Put the gutters on 4 January"
- "Start timing the gutters" / "Work on the gutters"
- "Move the rest" / "Reshuffle my day"

A task is found by its name, loosely: "the bins" finds *Put the bins out*. If two tasks fit, Assist asks which. An AI assistant also gets these as tools, plus a read-only list of a day's tasks, so it understands other ways of saying them. Anyone in the house can ask, the same as with the to-do lists, so a task marked Health never comes up. Stimworld puts its sentences in `custom_sentences/en/stimworld.yaml` itself; restart Home Assistant after an update so it reads them.

Actions: `stimworld.add_task`, `stimworld.complete_task`, `stimworld.set_context`, `stimworld.timer` and `stimworld.import_email`.

### Chores from your appliances

Have an automation add a task when something finishes, and tick it off when it's next used:

```yaml
# when the dishwasher finishes
- action: stimworld.add_task
  data:
    title: Unload the dishwasher
    stream: Chores
    key: dishwasher      # at most one open task for this key
    remind_in: 60        # a phone reminder in an hour if it isn't done
# when the next cycle starts
- action: stimworld.complete_task
  data:
    key: dishwasher
```

With a `key`, finishing again while the task is open brings it back to today and restarts its reminder instead of adding another. Reminders due between 10 pm and 7 am wait until 7:30 am. A reminder already on your phone disappears when the task is ticked off. Events: `stimworld_timer` (every timer change; `type` is `phase_end`, `started`, `stopped` and so on) and `stimworld_context` (when the context changes).

For example, dim the study lights when a break starts:

```yaml
triggers:
  - trigger: event
    event_type: stimworld_timer
    event_data:
      type: phase_end
      ended: focus
actions:
  - action: light.turn_on
    target: {entity_id: light.study}
    data: {brightness_pct: 30}
```

## Landfall valley

**Valley** opens the game view: a valley being reclaimed, built from your work.

- **Supplies** come from finished tasks (low 1, normal 3, high 5, critical 8; email and to-do list items 1) and focus time (1 for every 6 minutes). A day earns at most 40.
- **Today in the colony** has two tabs. **Tasks** lists the same tasks as Today, filtered by **Home**, **Work** or **Both**. The circle finishes a task, and **Done today** opens to show what's finished. **Colony** holds the places and readings. **Settings** at the top holds Look, Time of day and **Edit the valley**.
- **Today in the colony** lists the same tasks as Today. Each stands as a building in its stream's district. Select one to see its details in the sidebar, then finish it, reopen it, mark it focus or start a pomodoro. **← Today in the colony** goes back to the list.
- **Water**: Today and the valley show today's water from the Wellbeing Tracker, with a button that adds a glass (`wellbeing_tracker.log`, item Water).
- Finishing a task earns supplies; it doesn't raise a building.
- **The clinic** shows today's doses from the Wellbeing Tracker (`sensor.wellbeing_pops_reminders_waiting`). When a dose is due, a note above the clinic offers **Taken** (`wellbeing_tracker.log_dose`) and **Snooze** (`wellbeing_tracker.answer_reminder`). The clinic grows with the days you take every dose: 7 for a timber clinic, 30 for a small hospital.
- **Build** spends supplies on roads, zones, homes and decorations. **Edit** moves, adds and swaps buildings.
- **The meeting place** grows with the meetings you hold: a log pergola, then a timber gazebo (10), then a garden pavilion (40).
- **Colonists**: two for each home in use (the hauler's crew is three and the spring one), up to 24. They walk between homes and services only.
- **Notes for Claude** in Edit the valley take pictures too: **Add a picture**, or paste one into the notes. Each is stored as its own document (`review/img-<id>`), and the note lists them.
- **Readings**: battery and solar (`sensor.garage_sigen_inverter_battery_state_of_charge`, `sensor.garage_sigen_inverter_pv_power`), `weather.forecast_home` and `vacuum.dee`.
- The layout and edit notes are kept in Stimworld (`/api/game/doc/...`). **Stimworld** at the top returns to your tasks.

## Week

**Week**, in the navigation, is a board for planning: a column for each day, then **Any day** for things this week without a set day. Under it, **Not planned yet** lists open tasks with no day or week.

- **Work days** or **All week**: the Work view starts on your work days (Monday to Friday); Home and Both show all seven. Your choice is remembered for each. If tasks sit on a hidden day, the board says so.
- Click a day's name to open just that day: its whole schedule (times, places, Join) beside the tasks planned for it, with this week's other tasks to drag in. The arrows step through the days; **Week** or Esc goes back.
- Each day on the board shows its first three meetings; open the day for the rest. Events lasting several days (leave, a blackout) show once above the board.

- Drag a task onto a day to plan it, between days to move it, onto **Any day**, or down to **Not planned yet** to unplan it. **Add** under a day adds a task on that day (`#stream` and `!` work).
- Each day shows its calendar events (all-day ones first), and a bar for how much of the working day is in meetings, so you can see which days are full.
- A task due on a day, and not planned, sits on that day. Tasks planned for an earlier day and still open sit on today.
- The arrows go to other weeks. Calendars are read for this week and next.
- The search, filters and Home/Work switch apply here too.

## Blueprint

The Blueprint is your home as a tree: the home, its floors and Outside, rooms, zones inside rooms, and the things in them. A thing can sit inside another thing, like headphones kept with the bike. Open a row to see its details, the tasks on it and what it connects to, and add a task for it straight from there. The number on a row counts the open tasks on it and on everything inside it.

Use the pencil to edit a place or thing, or **Add** to make a new one. **Add inside** in the editor starts one inside the place or thing you're editing. Connections are for links that aren't "inside": a doorbell **connects via** its hub, a plant is **in a group** such as "Water plants", a tool is **lent to** a person. A task on a group counts for each thing in the group.

Click a name to open it in the side panel, as you would a task: its tasks, connections, files and details are all there and save as you edit. **Connect** searches tasks, places and things: put a task on it, say what it's inside, put something inside it, or link it via a hub, into a group or to a person. In a task, **Connect → At a place or thing** puts the task there.

**Table** shows the same places and things as rows. Click a heading for its menu: rename the column, sort, filter by what the column holds (text, numbers, dates or choices), group by it, or hide it; for fields of your own, change the type or the choices too. Active filters show as chips above the table. Drag a heading to move its column. Cells edit in place. **Fields** shows and hides columns and adds fields of your own (including single-choice fields), which also appear in the side panel.

**Map** shows the 3D floor map from the Floor Map app. Picking a room on the map opens its place here, and opening a place or thing highlights its room on the map. Link a place to its map room in its **Details → Room on the floor map**.

**Views** saves the way you're looking at the Blueprint (tree, table or map, search, filters, sort, grouping and columns) under a name, for every device. **Rules** adds tasks when something happens: a warranty is about to end, a task is completed (or repeats), something is lent, or a thing's status changes. In a place or thing's side panel, the pin and eye buttons on each detail pin it to the top or hide it, on this device.

### Files

A task, place or thing can carry photos, receipts, warranties and manuals. Files are stored in Airtable, in a base with a **Files** table that has a **File** attachment field, a **Type** single select (Photo, Receipt, Warranty, Manual), **Date Added**, a **Stimworld record** text field, and optionally **Asset** and **Plant** links. To turn files on:

1. At airtable.com/create/tokens, make a personal access token with `data.records:read`, `data.records:write` and `schema.bases:read`, limited to that base.
2. In Home Assistant, open the Stimworld app's **Configuration**, paste it into `airtable_token`, put the base id (it starts with `app`, from the base's web address) in `airtable_base`, save and restart the app.

Each file takes two Airtable API calls (the free plan allows 1,000 a month). Stimworld keeps a thumbnail, so looking at files costs nothing.

## Wall view

**Wall**, in the navigation, shows the time, today's tasks and the timer in large type, for a tablet on the wall or the desk. Tap a circle to tick a task off. Esc or **Leave wall view** goes back.

## Keys

Ctrl+K everything, 1 Today, 2 Week, 3 Streams, 4 Settings, 5 Blueprint, N add, / search, H W B switch (A for auto), P start or pause the pomodoro, D light or dark, Ctrl+Z undo, Ctrl+S sync an open task to Asana, Esc close.

## Calendars

On Today, events that have finished fold into one line ("2 earlier"); click it to see them. **Done today** shows the latest three.


**Settings → Calendars**: choose Home, Work or Off for each Home Assistant calendar. Today's events show in the **Schedule** on Today in time order: all-day events on one line, timed events with a line at now, tasks due at a time today in their place, and a **Join** button for Teams, Meet, Zoom and Webex links. Only titles, times, locations and meeting links are read; descriptions never are.

Each event links to where it can be changed: **Open in Google Calendar** (the arrow beside it, or tap an all-day event or a line in the Week) opens that event, or that occurrence of a repeating one, in Google Calendar. Home Assistant can't change Google events itself, so that's where to edit them. Events from other calendars open Home Assistant's calendar.
