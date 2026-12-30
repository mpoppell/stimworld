# Changelog

## 0.77.0

- **Notifications in your browser.** Every Stimworld notification now goes to each browser you've joined, with its buttons (Start · Skip, Done, Go on), and the first answer, from a browser or the phone, takes it off everywhere. Medicine reminders reach browsers too: a browser is added once to Health's "Where they go", and can be taken off there.
- **Your phone only where you want it.** Once a browser has joined, the phone gets a notification only for what you choose in Settings → Notifications: Home, Work or particular streams, or a task with "Send to my phone" switched on in its More details. Until a browser joins, the phone gets everything, as before.
- **Stimworld's own look.** Notifications say "Stimworld · …" with Stimworld's icon, and on Android its own icon, colour (Home, Work or Both) and group. Health tasks are "A task" in every notification.
- **Setting it up in Home Assistant** (two steps, once):
  1. Settings → Devices & services → Add integration → **HTML5 Push Notifications**. Home Assistant needs to be reached over HTTPS (Nabu Casa or your own certificate).
  2. In each browser you want notified, open your Home Assistant **profile** and switch on push notifications. The browser then shows in Stimworld's Settings → Notifications, switched on.
- The task's reminder field now says "Remind me at", since reminders reach browsers too. "Send a test" goes to every browser and phone.

## 0.76.0

- **A + to add a task right where you want it,** new or one you already have. Tap it, start typing: it lists your open tasks that match and aren't there yet, and "New task" last. It's beside Focus and Today on Today, in each day of the Week and Month, on a Week day's Planned list and on each stream on the Board. In the Schedule's Hours, tap any free time for the same box at that time; at the end of the Schedule's List there's a + that asks for a time.
- **A tidier planning view.** The task lists sit right beside the Schedule, with no empty middle. Fill the gaps and Clear the plan are on one row with the Day | Plan switch. List rows show their buttons when you point at them, so the lists read as tasks, not icons.
- **Hours** give a meeting or a task the whole width when nothing sits beside it, without the "Meetings / Your tasks" labels. A planned block's ✕ appears when you point at it, so it isn't hit by chance (on touch screens it stays).

## 0.75.0

- **No more "starts now" banner on Today.** When a planned task's time comes, Stimworld still asks by notification (Start · Skip). On screen, the task's own Schedule row has Start.
- **The question settles itself** once the task is started, finished or moved some other way: it comes off the phone too, instead of staying up until it's answered.

## 0.74.0

- Doses and reminders at the same time no longer sit on top of each other in Hours: marks close together step aside, side by side.
- A reminder done more than six days later says the date it was done ("done 16 Dec"), not a weekday that could be any week.
- Around the daylight-saving change, each task's first reminder and the joining of a session's rounds go by real time, not by how the clock time is written.

## 0.73.1

- **Buttons that did nothing inside Home Assistant now work:** Start and Skip on a time block, Ready on a meeting question, and on Health: Taken on a dose, logging a dose, a refill, the check-in, adding or removing a night's sleep, saving a record, and saving Health's reminder settings. They sent their answer to Home Assistant instead of Stimworld. A check now stops any screen doing that again.

## 0.73.0

- **Doses and reminders on the calendar.** The day's Schedule now shows moments as well as time:
  - **Each dose** at its time, with what happened: "taken 8:12 AM", skipped, missed, not answered, due or later. Tap it to open the medicine. Only your Everything account sees doses, and they never go into Home Assistant.
  - **Each reminded task once,** at its first reminder only, without the repeats and snoozes. It shows when it was done ("done 3:02 PM", or the weekday if it was another day) or "not done yet". A reminder still to come today shows as "later". This covers the laundry and dishwasher tasks your automations add, and any reminder you set yourself.
  - In List they're quiet rows among the rest. In Hours each is a small mark at its time, and a reminder's thin line runs down to when it was done.
- Days you look back on keep everything: worked time and reminders from tasks finished weeks ago still show on their day.
- Reminders follow the Home / Work choice, like your tasks.

## 0.72.0

- **Plan the day in the Day view.** A **Day | Plan** switch sits in the day's heading, beside the arrows. Plan switches the Schedule to Hours and moves your task lists in beside it: Focus, Carried over, Today and Coming up this week (on another day, that day's lists). Drag a task onto the day, or tap it and then tap a time. Fill the gaps and Clear the plan sit at the top. The arrows keep you on Plan for the next day. Day puts everything back as it was, including List if that's what you use, and going to another page does too. On a phone the lists go under the Schedule, and the Plan tab opens Plan. The old pop-up is gone.
- **See where a task will land.** Holding a task over Hours shows a block as long as the task, with the time it would get. Over the List, a line shows where it would go between two rows, and the time. Letting go gives it that time.
- **Focus tasks stay in the next free gap until you finish or move them.** A task put in today's Focus with no time goes into the next free gap from now, counting meetings and both Home and Work tasks as busy. If its time passes before you start it, it moves on to the next free gap, every minute. One you've placed yourself stays where you put it. If nothing fits today it stays in Focus with no time, until something does.
- **The time you work stays on the calendar.** Each session of a pomodoro or timer on a task shows on its day as a fixed block (Hours) or row (List), such as "UAT · 9:00 to 10:15 · worked 65 min", and in the Week's days. A session's rounds join into one block and the breaks aren't counted. A meeting pause or a stop starts a new block. Tap one to open the task. Stopping a Focus task you haven't finished keeps what you worked and puts it back into the next free gap. Switching the timer to another task does the same for the first one. Pausing takes its planned time off and resuming puts it back from now. A meeting pausing the timer leaves the time alone. Move the rest leaves alone anything you've worked on today.
- **Schedule rows have the task's own buttons:** Open in Asana (or its other link), Move to tomorrow, start or pause, and complete.
- Lengths are written one way everywhere: "45 min", "1 h", "1 h 30 min".

## 0.71.0

- **Finished tasks stay on the calendar.** A task you complete stays where it was, ticked and greyed: at its time in the Schedule (List and Hours), on its day in the Week and the Month (after the open ones). A task that was never planned shows on the day you finished it. In Hours, its time counts as free again.
- The Move to tomorrow button now has its icon, and a check makes sure every icon the screens use exists.

## 0.70.0

**A little face over each building with something waiting.** The note that popped up over the clinic is gone. Instead, a small round face with rosy cheeks bobs over any building with notifications, with a count on it. Press it to see them all:

- At the clinic: doses due (**Taken**, **Snooze**), supplies running low, alerts and a doctor's date. At the gazebo: a meeting that's on now.
- **Clear** tidies one away, and **Clear all** the lot. Clearing only tidies the valley (nothing is logged) and stays cleared for the rest of the day on this device. **Open the clinic** shows its card.
- Escape or pressing the face again closes the list. The faces hide while you're in Edit.

## 0.69.0

- **Reclaim is always on a ruin's card.** While you're short of supplies, **Reclaim it for N supplies** shows greyed out with how many more you need beside it, so you can see the option and how close you are. It turns on as soon as you have enough.

## 0.68.0

- **Your own colours.** Settings → Appearance has a colour for each of Home, Work and Both. Stimworld builds a whole light and dark palette from each, easy to read either way, with the markers (focus, in progress and the rest) blended in. **Same colour everywhere** gives every mode the Both colour, so the page stops changing colour as you switch. **Back to Stimworld's colours** undoes it. Colours go with your account; a pomodoro break keeps its quiet look.

## 0.67.0

- **Text size and spacing.** Settings → Appearance has Text size (Smaller, Default, Larger, Largest) and Spacing (Compact, Comfortable, Roomy). Compact fits more on screen; rows get shorter but never too small to tap. Both go with your Home Assistant account, so your phone and computer match. Light or dark still follows each browser.
- On a phone, the top bar and the Day / Week controls wrap onto a second line at the larger sizes instead of running off the screen, and small switches like Day / Week / Hours are 40 px tall so they're easy to tap.

## 0.66.0

- **Tidy-up, ready for text size, spacing and colour settings.** Text, spacing, corners, icons, layers, screen widths and animation speeds now come from one shared set of sizes instead of being written into each part. Nothing is meant to look different, apart from a few text sizes and corners moving by a pixel or two to the nearest shared size, and a handful of layouts switching at 599 or 839 px instead of 520, 699 or 899.
- On a touch screen, small buttons can now be hit anywhere within 40 px of their centre.

## 0.65.0

- **Starting a pomodoro on a task puts it in Focus and on today's schedule**, at the time you started (to the 5 minutes). A task planned for later today or another day moves to now. If Focus is already full, the task is still scheduled and a note says Focus was full.
- A task you've just placed by hand on a time that has already passed now also stays put while a timer is running, instead of jumping to now.

## 0.64.0

- **Talk to Stimworld through Assist.** "What's next?", "Complete the bins", "Plan the gutters for Saturday at 10", "Start timing the gutters" and "Move the rest" work as fixed sentences, so they're quick and work without AI. An AI assistant gets the same five as tools, plus a read-only list of a day's tasks, for anything said another way.
- A task is found by its name, loosely ("the bins" finds Put the bins out). If two fit, Assist asks which one. Plans are read back with the date ("Planned Clean the gutters for Saturday 12 December at 10 am").
- Anyone in the house can ask, as with the to-do lists, so a Health task never comes up.
- The companion integration is now 0.8.0: restart Home Assistant after updating.

## 0.63.0

- **Edit the valley is back in Settings.** The Edit button beside Build and Replay is gone; open Settings in the valley and choose **Edit the valley**. Links such as `#edit/clinic` still open it on one model.

## 0.62.0

- **Move the rest.** If a timed task's time passes and you haven't pressed Start after 15 minutes, it moves itself to the next free time: no meeting, no other task, and work hours for a work task. It asks again then. Miss it twice and it goes to the next day.
- Timed tasks left over from earlier days come into today's free time at 6:00.
- Today has a **Move the rest** button whenever tasks' times have passed, to do it straight away. Each batch can be undone.
- Each task on Today has a **Move to tomorrow** button. It keeps the time of day and takes the task out of today's focus.

## 0.61.0

- **Time blocks that track themselves.** When a planned task's time comes, your phone and Today ask: Start or Skip. Start times it with a pomodoro from that moment; nothing is timed until you say so.
- While a task is still being timed, the rest of the day's blocks quietly move back, past your meetings. A work block that no longer fits before the end of work moves to the start of the next work day.
- Skip sends a block to the end of the day. Finish early and Stimworld offers the next one: Start now or Wait.
- At the end of working hours a work task stops being timed and is first up the next work day.
- Only Everything accounts get these questions, and a Health task is just "A task" on your phone.

## 0.60.0

**Hours on the Calendar.** A day's schedule can show its hours to scale, and tasks are dragged straight onto a time. This is the first part of time blocks that track themselves; the second (asking at each block, timing it with a pomodoro and moving the rest of the day along) comes next.

- **List / Hours** on the Day's schedule and on the Week. Hours draws meetings on the left and planned tasks on the right, hour by hour. The choice is remembered on each device.
- Drag any task from the page's lists onto a time, with or without a time or estimate before. One with no estimate gets 30 minutes.
- Drag a block to move it, drag its bottom edge to make it longer or shorter, tap it to open the task, or take its time off with ×. Tap free time to open the planner.
- On the Week every day shares the same hours, so they line up, and a task dragged onto another day's hours moves day and time together.
- On a phone, a page's buttons now wrap onto a second line instead of running off the screen.

## 0.59.0

**The Board by importance or status, with quick chips.**

- **Columns** on the Board: by Stream (as before), Importance (Critical, High, Normal, Low) or Status (To do, In progress, Waiting).
- Drag a task to another column to change its importance or status. In progress and Waiting are the markers of those names; To do is neither. Picking many tasks and dropping them changes them all, with one Undo.
- **Chips** above the columns show only what matches: Focus, In progress, Waiting, Watching, Ongoing, High and above, Due this week, Planned today. Turn on several to narrow it further.
- Both are saved with the view, so a Board tab can open by status with its chips already on.

## 0.58.0

**Templates.** Save a task and its subtasks, and make them again for jobs that come round, like a move, a trip or a quarterly report.

- **Save as template** under an open task's More details keeps the task and every subtask below it: titles, notes, streams, importance, estimates, checklist steps and your own fields. Dates done and assignments aren't kept.
- Each task's day is kept as days from the top task's, such as "14 days before".
- **Make from a template** (the copy button beside Add a task) asks for the template and a start day, shows each task's day, then makes them all and opens the top one. Leave the start day blank to plan them yourself.
- **Settings → Templates**: rename one, change any task's days, make tasks from it, or delete it.
- Templates belong to Everything accounts; Assigned accounts don't see them, and nothing goes to Asana or Home Assistant.

## 0.57.0

**Arrange the open task.** Put its sections in the order that suits you, and choose when each shows.

- Press the Arrange button at the top of an open task. Drag sections, or move them up and down, and set each to **Always**, **When filled** or **Tucked away**.
- When filled: a section shows once it has something in it. Tucked-away sections, and empty "when filled" ones, wait under **More sections** at the bottom.
- **Save for me** keeps it for your account on every device. **Save for everyone** (Everything accounts) sets the layout each account starts from. **Use everyone's** drops your own.
- Assigned accounts arrange the sections they have, for themselves.

## 0.57.0

**Reclaim ruins with supplies, and Edit has its own place.**

- **Reclaim** is back for real. A ruin's card offers **Reclaim it for N supplies**: 80 a floor (up to 240), 120 for a farm. The colony clears the overgrowth and rebuilds it in timber, the ground around it turns green, and two colonists move in. It's saved with your town, so it shows on every device. If you're short, the card says how many supplies you still need. **Let it go wild again** undoes it and gives the supplies back, like anything you build.
- **Previewing a ruin reclaimed** moved to Edit: open the ruin there and use **Preview it reclaimed** (or **Preview it abandoned**). A preview changes nothing.
- **Edit** is now its own button in the valley's top bar, beside Build and Replay, instead of being tucked inside Settings. It opens the Edit view, where you review and arrange the models; links such as `#edit/clinic` still open it on one model.

## 0.56.0

**Month opens on this week.** The Calendar's Month now starts with this week and shows the four after it, so at the end of a month you can drag straight into the next.

- **<** shows this month in full, and **>** next month in full. From a whole month the arrows move a month at a time, and **This week** comes back.
- The first of each month shows its month, such as "1 Jan".
- The address for the first look is #/v/calendar/month; a whole month keeps its own, such as #/v/calendar/month/2027-01.

## 0.55.0

**Replay your week in Landfall.** The weekly review is a time-lapse in the valley.

- **Replay** in the valley plays the week back: each day and night turns in about 10 seconds, at 1×, 2× or 4×. Pause it, scrub along the days, or step to the week before.
- A lantern rises where each task was finished, on its stream's plot and bank, at the hour it was done; taller for more important work. Districts glow while you were in focus there. Tasks that slipped show and fade. The supplies count ticks up, and builds show as notes.
- At the end: what got done by stream, hours logged against your capacity, what carried over (plan it, send it back to the Inbox, or drop it), and the following week's load against capacity, day by day.
- **Capacity**: the hours you can work each day, in Settings → Home and Work. It starts at 7.6 hours, Monday to Friday.
- From now on Stimworld records when a task's planned day changes, and what you build in the valley, so later replays show more.
- Assigned accounts replay only their own tasks, without supplies, builds or anything marked Health.

## 0.54.0

**Your own fields on tasks.** Add fields such as Cost, Supplier or Stage, and fill them in on any task.

- Add them from the open task (**Add a field**) or from the table's **Fields**: text, long text, a number, a date, a link or a single choice.
- The open task has a **Fields** section, and each field is a column in the Table, to sort, filter and group by, and change in its cells.
- Rename, change or delete a field from its column's menu. A deleted field's values are kept, hidden.
- Kept in Stimworld only: nothing goes to Asana. A repeating task's next one keeps the values.
- Everything accounts make the fields; Assigned accounts fill them in on their own tasks.
- Checklists: ticking or rewording a step you've only just added no longer changes other new steps too, and a tick no longer flickers back while it saves.

## 0.53.0

**Checklists inside a task.** The open task has a **Checklist**: steps that don't need to be tasks of their own.

- Tick, reword or remove a step, or type in **Add a step**. Ticking the last one offers **Complete it**.
- A task's row says how far along it is ("2 of 5").
- Kept in Stimworld only: nothing goes to Asana. A repeating task's next one gets the steps again, unticked.
- Assigned accounts can tick the steps of their own tasks.
- The ↻ icon now shows beside a repeating task's note.

## 0.52.0

**Repeat on any task.** A task made in Stimworld has a **Repeat** field: **Daily**, **Weekdays**, **Weekly**, **Monthly**, **Yearly**, or **Custom** (every N days, weeks, months or years; on ticked days; the same date or weekday; **On a schedule** or **After it's done**).

- **Completing it** makes the next one, with the same notes, stream, importance, estimate and assignment. A planned day and due date move on together. Missed ones don't pile up.
- **Undo** or **Restore** takes the next one back.
- A ↻ note on the row says how it repeats, and the Table has a **Repeat** column under Fields.
- **Never** stops it. Asana, Gmail, Home Assistant list and medicine tasks keep their own repeats.

## 0.51.0

**Change many tasks at once.**

- **Pick** tasks with **Ctrl/⌘-click**, or **Shift-click** for a run. The Table has tick boxes, with one to pick every task shown. On a phone, **hold** a task, then tap others. While picking, a click picks; **Esc** or **×** stops.
- A bar along the bottom: **Today**, **This week**, **Pick a day**, **Unplan**, **Stream**, **Importance**, **Focus**, **Complete**, **Archive**. One **Undo** puts them all back.
- **Drag** one picked task and the rest come with it.
- Assigned accounts can do this to their own tasks: plan, unplan, focus and complete.
- Ctrl/⌘-click no longer opens a task's original; use its link button. On a phone, drag a task by its handle.

## 0.50.0

**An Inbox for new work.** Tasks that arrive from Asana, starred Gmail, Home Assistant to-do lists and automations now wait in a new **Inbox** tab, with a count, until you decide them.

- **One at a time**: **Today**, **This week**, **Pick a day** or **Someday**; set the stream, importance or focus as you go; or **Done**, **Not mine** (archived here only) or **Later** (back tomorrow). It moves on by itself.
- **List** shows them all; opening one counts as seen.
- Tasks you add yourself, Blueprint rules, medicine, and anything already planned don't go through it. Nothing from before this release is in it.
- Assigned accounts don't have it.

## 0.49.1

Newer versions of the packages Stimworld runs on (FastAPI, Uvicorn, httpx, websockets, tzdata). Nothing changes for you.

## 0.49.0

**Month in the Calendar.** The Calendar's switch is now **Day / Week / Month**.

- A grid of weeks from Monday, with week numbers down the left and each day's task names.
- **Click** a name to open it. **Drag** it to another day to change its planned day (the due date stays).
- **+2 more** opens a crowded day in place. **+** on a day (or double-click it) adds a task there.
- Days of the months either side show greyed: they take drops, and pressing the date opens their month.
- **Work days / All week** is shared with Week. **Colour by** Stream or Home/Work is saved with the view.
- **Unplanned** opens a panel of tasks with no day, with a search box, to drag onto days. On a phone it's a sheet.
- Each day shows its total estimate: amber past your working hours, red past one and a half times them.
- All-day events by name, a count of meetings, and a flag on a task's due day.

## 0.48.0

**One Day in the Calendar.** Today and the one-day page are now one **Day**, for any day.

- **Previous day**, **Today** and **Next day** sit by the date on every day.
- On today: focus, next up, the water meter and meeting questions, then the schedule and tasks, as before.
- On another day: its schedule beside its planned tasks, with the week's other tasks to drag in.
- Pressing a date on the Week opens it as Day, and **Day / Week** follows.
- Week's **This week** button is now **Today**.

## 0.47.0

**Views as tabs.** One row of tabs now sits across the top: **Calendar**, **Board**, **Table** and **Blueprint**. The side bar has one **Views** entry in place of Today, Week, Streams and Blueprint.

- **+** makes a new view: Calendar, Board, List or Table of tasks, or Tree, Table or Map of things. Set its filters, grouping and sort as you like.
- A **dot** marks a tab you've changed. **Save** keeps the change for every device; **Discard** drops it. Unsaved changes stay on this device until you do either.
- A tab's menu has **Rename**, **Duplicate**, **Copy link**, and **Delete** (or **Reset view** for the four built-in tabs). Drag tabs to reorder them. Keys 1 to 9 open them.
- **Addresses you can bookmark**: each tab has its own, such as `#/v/table?group=col:planned`, and a changed tab's address carries its changes.
- **Filter** on Calendar, Board and List filters their tasks, as the table does.
- **Calendar** has **Day / Week**. (Month comes in a later release.)
- Saved views from before became tabs. Old addresses still work.
- Assigned accounts get Calendar and Blueprint, to look at.

## 0.46.0

**Saved views for tasks.** The Streams page has a **Views** menu, like the Blueprint's. Set up your tasks the way you like (list or table, search, filters, sort, grouping, columns), then save it with a name. It's kept in Stimworld, so every device has it. Pick a view to bring it all back, filters included. A dot after the name means something has changed since you saved it, and **Update** saves the change. Views keep their tasks within Home / Work / Both, whichever is chosen, rather than switching it.

Also: a planned day's group in the task table no longer shows the date twice.

## 0.45.0

**A table of tasks.** The Streams page has a **List / Table** switch (this device remembers it).

- **Columns**: Task, Stream, Planned, Due, Importance, Estimate and From at first. In **Fields** you can add Home/Work, In progress, Waiting, Asana's priority score, Time logged, Connections, Updated and Status.
- **Column headings** sort, filter, group, hide and rename, as in the Blueprint. Renames stay on this device.
- **Group by** Stream (at first), Planned, Importance, Home/Work, From or Due.
- **Change things in place**: planned day, due date, importance and estimate. The title opens the task, so an Asana task's title still goes to Asana only with Sync to Asana.
- **Drag a task** to another group to move it to that stream, plan it for that day, or change its importance.
- **On a phone** it's the same as the Blueprint table: one row of tools, plain cells, and a card to change a field. The Stream card moves a task to another stream.
- Done tasks show when you filter Status for them.

Also: the "Open" button in the Blueprint's phone card has its icon, and group headings in both tables stay in view when a table scrolls sideways.

## 0.44.0

**Meetings pause the pomodoro.**

- **A meeting pauses focus.** When a timed event on a Work calendar starts during a focus round, the round pauses, and your phone says so with **Keep going** and **Stop**. The meeting isn't logged as focus time.
- **It holds the next round.** If a break ends during a meeting and focus rounds start by themselves, the next one waits instead.
- **It asks when it's over.** When the meeting ends, your phone asks "<Meeting> is over. Back to <task>?" with **Go on** and **Stop**. Nothing starts again by itself. Meetings back to back, or with 5 minutes or less between them, count as one, so it stays paused until the last ends.
- **Your choice wins.** Keep going, or start a pomodoro during a meeting, and that meeting leaves it alone. Breaks, plain timers, all-day events and Home calendars are never paused.
- The top bar says **Paused for a meeting**, **Waiting for a meeting** or **Meeting's over**. Switch it off in Settings → Pomodoro → **Pause focus for meetings on Work calendars**.
- Home Assistant's timer entities and Assigned accounts never see which meeting it was.

## 0.43.1

**Change a field from the Blueprint table on a phone.** Tap a cell and a card rises from the bottom to change just that field: tap a choice (kind, place, status) and it's saved, or type a value and press Save. "Open" in the card, or the thing's name, opens the whole thing.

## 0.43.0

**The Blueprint table on a phone.** It stays a table, made for a phone: search on top and one row of controls below it that scrolls sideways (Tree / Table / Map, Add, Wish list, Views, Rules, Group by, Fields, filters and the count). The name column is narrower and pinned, so three or four columns fit beside it. Cells show plain text, so nothing changes by accident while you scroll, and tapping a row opens the thing to change it. The desktop table is unchanged.

## 0.42.0

**Connections, next.**

- **Waiting clears itself.** A task waiting on a thing goes ahead once you have it (ticking it off a To get list counts), and waits again if it goes back on the wish list. Waiting you set by hand stays.
- **Meetings ask when they end.** A task waiting on a meeting: when the meeting ends, your phone and a card on Today ask "<Meeting> has ended. Can <task> go ahead?" with **Ready** and **Still waiting**. A recurring meeting asks again after its next one.
- **Medicines in connections.** Connect tasks to your medicines from Health, and put them on a To get list (ticking only ticks; Health counts the supply). Refill and new-script tasks connect to their medicine, and tapping a medicine opens its sheet in Health. Only Everything accounts ever see them.
- **Assigned accounts** see the Blueprint of the places and things their tasks touch, to look at only. They can add tasks of their own and connect them to what they can see; whoever can see what a task is connected to sees it too.
- **On a phone**, Connect and the connections outline take the whole screen with big rows, the outline goes one level at a time with a Back button, and To get lists have big ticks.

## 0.41.1

**Pause Health reminders from Stimworld.** Settings → Health reminders has **Pause reminders**: for an hour, until 8am, for a day or for a week, with **Resume reminders** while paused. Once Stimworld takes over, Wellbeing can't pause them any more, so this is where it's done.

## 0.41.0

**Switch Wellbeing off, when you're ready.** Once Stimworld has your health log, Settings → Health has **Switch off Wellbeing**. It asks once more, then:

- Backs Wellbeing up (a Home Assistant backup of the app, so it can be restored).
- Removes Wellbeing's integration and its 28 Health entities, so nothing about your medicines is left in Home Assistant.
- Keeps your **Awake switch** under the same name, now from Stimworld, with the same signals. The Wake up automation and your Sleep as Android script carry on. Change its signals in Settings → Devices & services → Stimworld → Configure.
- Swaps the Wellbeing card on your Home dashboard, and the Dex tiles on the Life dashboard, for the Stimworld Health card.
- Uninstalls Wellbeing. Hand back ends.

If a step can't be done, it stops there and says which and why; the backup always comes first.

Restart Home Assistant after updating, for the integration (0.7.0).
## 0.40.1

**Asana: Stimworld waits as long as Asana asks.** When Asana says to slow down, a short wait (up to 30 seconds) is waited out without losing the read in progress. A longer one is kept: Stimworld doesn't ask Asana again until it has passed, because asking early makes Asana's wait longer. Settings → Asana says how long it's waiting.

**Asana: you're told when not all your tasks were read.** Stimworld reads up to 12,000 tasks assigned to you. If you have more, Settings → Asana now says it stopped early and some may be missing, instead of stopping without a word. A quick read that stops at the limit makes the next read a full one, so changes it missed come in.

## 0.40.0

**Ready to take over from Wellbeing.** Settings → Health now has a **Take over from Wellbeing** button. It's ready once Stimworld's plan has matched Wellbeing's for 2 days in a row (before then, you can take over early after confirming). Nothing changes until you press it. Then:

- **Stimworld sends your reminders,** worked out exactly as Wellbeing did: the same notifications, repeats and announcements. Answers to notifications already on your phone still work, and tapping one opens Health.
- **Every Health button works:** take, log, refill and change medicines (supply, when you take them, reminders), answer the check-in, change or remove a night, and add or change medical records.
- **Health reminders in Settings:** phones, speakers and voice, quiet hours, snoozing, check-in and water reminders, waking up and your sleep goal.
- **Refills and new scripts become Health tasks** in your Home stream, seen only by Everything accounts. Wellbeing takes its items off Home Assistant's Health to-do list.
- **The Health card** gets a **Log** button for the next dose.
- **Assist:** your assistant can log a dose and say when the next one is. Replies are short, and name the medicine only when you ask.
- **Hand back to Wellbeing** is there for 14 days, if anything isn't right.

Needs Wellbeing 0.38.0. Restart Home Assistant after updating, for the integration (0.6.0).

## 0.39.0

**The Outdoors card moves into Stimworld.** The weather card (heads-up, rain for the next 12 hours, UV, pollen, fire danger and the next few days) now comes with the Stimworld integration, unchanged, so it stays when Wellbeing is switched off.

- Cards already on your dashboards keep working with no change: Stimworld's card also answers to Wellbeing's name for it.
- In the card picker it's **Outdoors**. Until Wellbeing is switched off you may see it listed twice; both are the same card.
- Restart Home Assistant after updating, so it loads the new integration (0.5.0).

## 0.38.0

**A Health card for your dashboards.** The Stimworld integration adds a **Stimworld Health** card: your next dose, how many of today's are taken, last night's sleep, and anything running out, with a link to the Health page.

- Home Assistant says who's looking at the dashboard, and only Everything accounts see anything. For everyone else the card stays hidden. It uses no entities, so nothing about your medicines is in Home Assistant.
- Restart Home Assistant after updating, so it loads the new integration (0.4.0). The card then appears in the card picker.
- It only shows for now: you still log doses in Wellbeing.

## 0.37.0

**Health, with your own data.** A new Health page shows your sleep, today's doses, your medicines and when they run out, the check-in, the last week and your medical records, from your Wellbeing log. Wellbeing keeps sending your reminders, and changes are still made in Wellbeing for now.

- Health appears once you've copied your Wellbeing data (Settings → Health). Stimworld then copies it again every 10 minutes, so it stays up to date.
- The numbers come from Wellbeing's own logic, copied into Stimworld, so run-out dates and doses match Wellbeing's.
- Only Everything accounts see Health. Nothing from it goes into Home Assistant.
- On a phone, Today and Week share one item at the bottom, with a Day | Week switch, which makes room for Health.
- **Side by side:** after each copy, Stimworld works out the doses it would plan from your schedules and checks them against Wellbeing's, without sending anything. Settings → Health shows each day of the week: matched, or what differed. This is the check before Stimworld takes over your reminders.

## 0.36.0

**Wellbeing starts moving in.** Wellbeing keeps sending your reminders, as before.

- **Settings → Health → Copy from Wellbeing** copies your Wellbeing log into Stimworld's own health database, in Wellbeing's layout. Until Wellbeing is switched off it's a copy: copying again replaces it, and the copy before is kept. A copy that fails changes nothing. Needs Wellbeing 0.37.0.
- Only Everything accounts can copy, or see when it was copied, and it's always the log of the account asking.

## 0.35.0

**Access rules: each Home Assistant account sees only what it's meant to.**

- **Accounts, in Settings.** Each Home Assistant account appears the first time it opens Stimworld. You choose what it sees: **Everything**, only what's **Assigned** to it, or **Nothing**. A new account starts at Nothing, and sees a page saying so. Your own account (the person in Settings → presence) gets Everything.
- **Assigned to.** An open task, place or thing says who it's assigned to. An Assigned account sees its tasks in Today and Week, with what they're connected to, and can complete, reopen, plan, mark them and write notes. It gets no Settings, Asana, email, calendar or activity, and the valley shows only its tasks.
- **Health.** A task, place or thing can be marked Health. It then shows only to Everything accounts and whoever it's assigned to, never through a connection, and never in Home Assistant.
- **Home Assistant shows only what anyone may see.** Its Tasks list, sensors and the timer leave out anything marked Health, because every Home Assistant account can see them. A Health task isn't sent to a Home Assistant to-do list, and a task already in one can't be marked Health.
- **Undo is your own.** Each account can undo only its own last action.
- Privacy checks: every level against every way in, for reads and changes, run in CI.

## 0.34.0

**The server's large files are split into small ones.** Nothing you see or do changes.

- `work`, `asana_sync`, `engine`, `register` and `api` are now folders of small files, one job each, every one under 20 KB with a note saying what it's for. This makes the server easier for the local coder to read and change, and comes before access rules, which change these same files.
- A new check fails if a server file goes over 20 KB.

## 0.33.2

**Small fixes left over from connections, and quicker checks.**

- **A task's place shows once** in its Connections, instead of under both At and Where.
- **No button that does nothing.** A task whose old link isn't safe (one saved before 0.30.0) no longer shows an Open link button.
- **The Blueprint map says when the Floor Map app isn't installed,** instead of showing an empty frame.
- **Ticking a task on a To get list** completes it the usual way: it goes to Home Assistant or Asana straight away, and its reminder and timer stop.
- **For whoever changes the code:** a pull request now runs only the browser checks its changes reach (the label `full` runs them all), the before-and-after comparison runs only when asked (the label `compare`), and the check of the comparison tool itself takes under a minute instead of ten. Dependabot keeps the image on Python 3.13 and Node 22, the versions the checks run on.

## 0.33.1

**Older faults in Landfall valley, fixed.**

- **Tasks on a phone.** The task list has a Close button. Before, it stayed open once you'd opened it.
- **Dose reminder on a phone.** It stays inside the screen and no longer covers the task list.
- **Undo** after finishing a task puts it back in Focus. The Undo button no longer disappears when the valley refreshes.
- **When Stimworld refuses a change**, the valley goes back to how it was, so you can try again.
- **Links to a building you added** open it on every device, not only the one you added it on.
- **Four missing paint colours are back.** They showed as window glass on autumn maples, barn roofs, farmhouse doors and bunting.
- **The valley's sample day** uses made-up medicine names.
- **For whoever changes the code:** the ruins, meeting place and supply stores are split into smaller files, and the gallery shows every building, bridge and tree on its own.

## 0.33.0

**Landfall valley, rebuilt in small parts too.**

The valley was one 4,400-line page. It's now small, documented React components on a newer version of three.js, the library that draws it. Every building, tree and street is where it was, and it should look and work as it did, apart from these:

- **A shift's countdown** stays on screen when the valley refreshes. It used to disappear.
- **Build's hint** goes back to normal when you point somewhere else, instead of keeping an old message.
- **Storybook at night** is very slightly different, because the newer three.js lights the aurora in its own way.

## 0.32.0

**The same Stimworld, rebuilt in small parts.**

Every screen except Landfall valley is now made of small, documented React components, so a change touches a few short files instead of one very long one. It should look and work as it did, apart from these:

- **Blueprint table.** Things with nothing in a column go last whichever way you sort. Press a count to open that thing in the tree (this did nothing before). **Room on map** shows the room's name. The column menu no longer brings up your phone's keyboard by itself.
- **Blueprint tree.** Each thing's icon keeps its own colour, instead of picking up the colour of the room it's in. Opening Blueprint in Map shows the map straight away.
- **Adding a thing** offers the same fields as the thing's own sheet, and comes up from the bottom on a phone.
- **Dark mode.** The headings and grey text in the outline and To get lists are readable.
- **Subtasks** show as soon as you add them. A task that couldn't be added to a day stays in the box, so you can try again.
- **Nothing typed is lost when saving fails.** Notes, names and new tasks stay in their box, with a message saying why.
- **Keyboard.** Arrow keys move between side-by-side choices such as Home, Work and Both.
- **The top bar on a phone** fits when a timer is running or there's something to undo. It was too wide before, which pushed the page sideways.
- **Week on a phone** shows a past day even if nothing was planned.
- **Settings** explanations are quieter and closer to what they explain. The list of keys includes 5 for Blueprint.

## 0.31.0

**Connections for everything.**

- **Anything connects to anything.** Tasks, places, things, people and meetings can all connect to each other. **Connected** is the usual way; Waiting on, To get, Where, Part of, Leads to and the Blueprint's ties are the others.
- **One Connect box.** On a task, a thing or a meeting: choose how they're connected, then search tasks, things and meetings together, nearest first. If nothing fits, make a new task, thing or meeting right there.
- **To get lists.** Give a task (a trip to Bunnings) things or tasks to get, and tick them off one by one. A wish-list thing becomes Owned when ticked. When everything's ticked, the task asks **All got. Complete the trip?**
- **Waiting on things and meetings.** A task can wait on a thing or a meeting as well as a task. Waiting on a task still clears itself; waiting on a thing or meeting stays until you clear it.
- **Make a thing from a task.** Copies "Buy screws" into the Blueprint as a thing on the wish list, connected to the task.
- **The outline** (Show all) replaces the task map: what's inside something and what it connects to, grouped and counted, opened a level at a time. It works on a phone.
- **Meetings are remembered.** Tap a meeting in the schedule to connect to it: to this one, or to every one when it repeats. A meeting can be not booked yet; when one turns up on your calendar within 90 days, it asks **Is this it?**
- **A task can be in several places.** The first stays its main place.
- Your existing connections, Blueprint ties and task places moved into the new list. A copy of the database from before the move is kept as `stimworld.db.before-connections`.

## 0.30.0

**Safer links, and checks every release has to pass.**

- **Links.** A link you save on a task, place or thing, or in a link field of your own, can be a web address (http or https), an email address (mailto:) or a phone number (tel:). Anything else is refused with a message saying so. A link saved before this release that isn't one of those (such as one starting `javascript:`) now shows as plain text instead of something you can tap.
- **Protective headers.** Stimworld now tells your browser to run only its own scripts, to show it only inside Home Assistant, and not to pass its address on to sites you open from it.
- **Checks before every release.** Each version is now opened in a real browser at phone and desktop width before it's built: every view, a task's panel and Landfall valley, plus adding, editing and completing a task. A script error, a stray "null" or "undefined" on screen, or a page wider than your phone stops the release until it's fixed. Each release is also checked for known security problems in the packages Stimworld uses, and updates to those packages are proposed weekly.

## 0.29.2

- Fixed: the Home/Work chip at the top of the phone layout read "Work null" (or "Home null") unless you'd picked a side by hand. An empty Asana notes field also showed a stray "null" under its Add button. Neither can happen anywhere in the app now.

## 0.29.1

- **Asana task titles go to Asana.** On an Asana task, the title now waits for **Sync to Asana** (or Ctrl+S) like Asana's own fields, marked with an Asana tag while it waits, and then renames the task in Asana. The title here follows Asana again afterwards, including one you'd renamed here before. A subtask shown on its own as "Parent › Name" only sends its own name. Stimworld's Notes on Asana tasks still stay here.

## 0.29.0

**Saved views, rules and pinned fields.**

- **Saved views.** **Views** in the Blueprint saves what you're looking at under a name: tree, table or map, the search, wish list, filters, sort, grouping and columns. Saved views are kept in Stimworld, so they're the same on every device. Pick one to go back to it; a dot shows when you've changed it since, and **Update** saves the change. Rename or delete views from the same menu.
- **Rules.** **Rules** in the Blueprint adds tasks for you when something happens: a warranty is about to end, a task is completed (with **Add the same task again** it becomes a repeat, like pruning every year), something is lent to someone, or a thing's status changes (say, to To sell). Choose the task's words ({thing}, {place}, {date}, {person} and {title} are filled in), when it's due, its stream and importance, and limit a rule to a place and everything in it. Each rule adds a task once per occasion; switch rules off without deleting them. Four ready-made rules get you started.
- **Pinned fields.** In a place or thing's side panel, pin the details you check most to the top, put them in your order, and hide the ones you never use. This is remembered on each device, so your phone and desktop can differ.

## 0.28.2

- **Plant care guides from Airtable.** When the Airtable token is first set up, Stimworld copies each plant's generated care guide (planting, care, pruning, propagating) into its **Care guide**, once.

## 0.28.1

- **More columns.** Plants have native to, growth habit, roots, leaf, flower and berry colour, flower type, flowering and berry seasons, what they tolerate, and a care guide; things have an estimated cost. Every detail now has a column in the Blueprint table (most hidden until you turn them on in **Fields**), and plants show their details in the side panel.
- **Models.** A file can be a 3D model as well as a photo, receipt, warranty or manual.
- The import can add details and list files already in Airtable without moving anything.

## 0.28.0

- **The floor map in the Blueprint.** **Map** shows the 3D floor map from the Floor Map app (1.3.4 or later) beside your places and things. Pick a room on the map and that place opens in the side panel; open a place or thing here and its room is highlighted on the map. Each place says which map room it is under **Details → Room on the floor map**; things follow the place they're in.

## 0.27.1

- **A menu on every column heading** in the Blueprint table. Click a heading to rename the column (for everyone; built-in columns can go back to their usual name), change a field of your own's type, sort, filter, group by that column, or hide it. Filters fit the column: text contains, is or is empty; numbers =, ≠, >, <; dates before, after, within the next few days or passed; choices like kind and status pick any of several values. Each filter shows as a chip above the table; × removes it. The filter row under the headings is gone.
- **Single-choice fields.** A field of your own can be a single choice with a list of options, picked from a dropdown in the table, the side panel and the editor.
- **Photos make an Assets record too.** The first file of any kind added to a thing creates its Assets record in Airtable, so every file hangs on one.

## 0.27.0

**The Blueprint as a table, and files on tasks, places and things.**

- **Table view.** Switch the Blueprint between **Tree** and **Table**. The table lists every place and thing with its kind, where it is, status, open tasks, sizes, supplier, cost, purchase date, warranty and notes. Click a heading to sort, type in the row under the headings to filter a column, drag a heading to move the column, and group rows by room, kind or status. Edit any cell in place: it saves when you leave the cell or press Enter. Your column choices are remembered on each device.
- **Your own fields.** **Fields** shows or hides columns and adds your own (text, long text, number, date or link). Your fields show in the table, in the editor and on each place or thing.
- **Files.** Add a photo, receipt, warranty or manual to a task, place or thing. The file goes to your Airtable base's Files table, linked back to the Stimworld record; Stimworld keeps a small thumbnail so showing files uses none of Airtable's monthly calls. Photos are shrunk to at most 2,400 px first. A receipt, warranty or manual for a thing that has no Assets record in Airtable makes one. Tap a thumbnail to open it in Airtable; × removes it from both.
- **Places and things open in the side panel, like tasks.** Click a name in the tree or table to open it beside the list: name, kind and status, its tasks (tick them off or open them as usual, or add one), its connections, its files, and its details, all saving as you edit. **Add inside** starts something new in it.
- **One way to connect.** **Connect** on a place or thing searches tasks, places and things: put a task on it (or add a new one), say what it's inside, put something inside it, or link it via a hub, into a group or to a person it's lent to, making the group or person if they're new. On a task, **Connect** has **At a place or thing**, which replaces the Where picker; where a task is now shows at the top of its Connections, and opens that place or thing.
- **New options:** `airtable_token` and `airtable_base` in the app's Configuration.

## 0.26.0

**The Blueprint: your home's places and things, with their tasks.**

- **A new Blueprint view** (Blueprint in the menu, or 5) shows your home as a tree: the home, its floors and Outside, the rooms, the zones inside rooms, and the things in them, including things inside things. Open a row to see its details, its tasks and what it's connected to, and to add a task right there. The badge counts open tasks on it and everything inside it; red means one is overdue. Find a place or thing by name, botanical name, supplier or notes. Wish-list things are hidden until you turn on **Wish list**.
- **Add and edit places and things** with the pencil: name, kind (home, floor, room, zone, outside, other place, person, thing, plant or group), status (owned, wish list, to sell, lent, gone), what it's inside, and its details: size, supplier, cost, purchase date, serial number, warranty, link, Home Assistant entity, plant care and notes. **Add inside** starts a new one in it. Deleting one moves what was inside it up a level and keeps its tasks.
- **Connections between things:** connects via (a camera via its hub), in a group, and lent to a person. Lending something marks it Lent until the connection is removed.
- **Where on every task.** The task panel has a **Where** picker, and task rows show where a task is. **Show in Blueprint** jumps to it.
- **A one-time import** (`POST /api/register/import`) brings in places, things, connections and tasks from a prepared export, such as an Airtable base. Running it again updates what it brought in instead of doubling it.

## 0.25.0

**Tasks save as you edit, and say what they sync with.**

- **No more Save button.** Title, notes, streams, importance, planned day, reminder and link save as you edit: typing after a short pause or when you leave the field, everything else straight away. For a task on a Home Assistant to-do list, the title and notes go to that list too, marked with a small sync icon. The bottom of the task says when it's saving and when it's saved.
- **Sync to Asana.** Asana's own fields (Notes / Next Steps) no longer save one at a time. Edits to them wait, marked, until you press **Sync to Asana** at the bottom of the task or Ctrl+S. Leaving the task with edits still waiting asks first.
- **Syncs:** under the title lists every app the task keeps in step with: Home Assistant, Wellbeing, Asana or Gmail. Hover or focus an app to see what goes across. A flagged Outlook email says **From: Outlook**, since nothing goes back to Outlook yet.

## 0.24.6

- **The ruins are abandoned again.** Finishing tasks no longer reclaims them, since tasks earn supplies now. Every ruin starts overgrown; you can still preview one reclaimed from its card.
- **The meeting place has three tiers** and a more natural look, in rough log timber with cedar shingles, climbing vines, wildflower drifts, boulders and a winding stone path. It starts as a log pergola under a vine, becomes a shingled timber gazebo after 10 meetings and a garden pavilion with a lantern, pond and shade trees after 40. Meetings count once they've ended (`meetings_held`, kept in `valley/meetings-held`). Preview the tiers from its card or in Edit the valley.
- **The camera flies to the right place.** Selecting a place used to aim at the middle of its model group, and many places sit inside a group at the centre of the map, so the camera often went to the wrong area. It now frames the parts you can see and backs off far enough to show the whole thing.

## 0.24.5

- **Pictures in Notes for Claude.** In Edit the valley, **Add a picture** under a model's notes, or paste one straight into the notes box. Each picture shows as a thumbnail you can open full size or remove with ×. Pictures are shrunk to at most 1,000 px and kept in Stimworld beside your notes.
- **Fewer colonists, going where they live and work.** The colony starts with six people: three from the hauler's crew, two at Unit 1 and one at the spring. Each reclaimed building, home added in the editor and home grown in Build brings two more, up to 24. They walk between those homes and the services (the clinic, Supplies, the gazebo, the power plant, the station, and any services you build), go inside for a while, then carry on. They no longer wander the whole town.
- **Supplies is stacked tidily.** Pieces sit square in bays rather than tipped on a loose pile. Each one rests only on something at least as big and flat: nothing goes on sacks, and only a barrel goes on a barrel. The middle bays fill and rise first, up to five high.
- **The meeting plaza is now a garden gazebo**: a large white octagonal timber pavilion standing on the grass with no base. It has a sage shingle roof with a lantern, benches and a table inside, a hanging lamp, and flower beds, clipped shrubs and stepping stones around it.

## 0.24.4

- **Edit the valley: set how high things sit.** **Raise** and **Lower** under **Place it** (E and Q while Move is on, Shift for finer steps) lift anything you can move off the ground or sink it in. **Put it back** resets the height too.
- **Supplies is a real heap** now, with no base under it: boxes, timber and pipe on pallets, sacks and barrels, each piece resting on what's already there, so it grows up and out like a pile. It keeps growing to 160 pieces, at about 1,400 supplies.
- **Preview the heap**: pick Supplies in Edit the valley and slide to see it at any number of supplies. Yours come back when you pick something else.

## 0.24.3

- **Every model in the valley can be moved** in Edit the valley: bridges, props such as the billboard, water tower, windpump, railway carriage, signs and wrecked cars, and the supply yard too. The exceptions are the sky and land, the roads and your builds (moved in Build), the colonists and Dee (they walk their routes), the dependency cables and the trees (one merged model).
- **The supply yard**, now called **Supplies** and listed with the colony landmarks: wooden boxes in three sizes, pallets of planks and of metal pipe, sacks and barrels. Smaller boxes stack on bigger ones and the pallets build up in layers as your supplies grow.

## 0.24.2

**Edit the valley: move things on the map, and a clearer sidebar.**

- **Look, Move and Add** are tools at the top of the editor, with a line saying what each does. With **Move** on, drag any building, ruin, wall or landmark on the map to move it. Once one's picked, dragging anywhere moves it. R turns it, Shift+R turns it back, and **Put it back** returns it.
- **Details take the whole sidebar**, with **← All models** to go back to the list (the same as the game's sidebar).
- **Turn** (it spun the view) is now **Spin**, beside **In the valley** and **On its own**.

## 0.24.1

- **Your supplies pile up beside the hauler**: one crate for every 5, stacked into a stepped pile on pallets, growing as you finish tasks and shrinking as you build. Lanterns rise from it when supplies come in. Select it (or **Supplies** in the Colony tab) to see the count and go straight to **Build**.
- Fixed: the valley could show negative supplies. A layout saved in the browser for the sample valley could stand in for yours in Stimworld, without the supplies that paid for it. The live valley now keeps its own copy, so Stimworld's layout always counts.

## 0.24.0

- **Tasks earn supplies, not buildings.** Finishing a task earns supplies by its importance (low 1, normal 3, high 5, critical 8; email and to-do list items 1), to spend in **Build**. Lanterns rise from the spring when they come in. Task details say what a task earns.
- **Today in the colony has Today's sections**: Focus, the day's **Schedule** (each meeting's start and end, and what's on now), Carried over, Also today, Done today and **Coming up this week**. Under the title, a summary such as "3 to do, 1 critical, 2 done".
- **A water meter**, from the Wellbeing Tracker, on Today and in the valley: today's glasses against your goal, with a button that adds one. It answers a water reminder that's waiting, the same as its +1 button on your phone. It needs Wellbeing Tracker 0.34 for the count to show all day.

## 0.23.1

- Fixed: Asana subtasks of subtasks went missing when the subtask above them was also in your slice. Subtasks now come in at any depth, each inside its own parent and counted in that parent's progress, in the top task's stream. Ones finished in the last 14 days come in as done.

## 0.23.0

**A tidier valley, and the Claude artifact runs on the same data.**

- **Today in the colony has two tabs.** **Tasks** shows what's in focus and to do. Each task has a circle that finishes it without leaving the list, and **Done today** is folded away until you open it. **Home**, **Work** and **Both** moved here from the top bar, because they filter this list. **Colony** holds the places and readings: battery, solar, weather and Dee, the clinic's next dose, the meeting plaza with today's meetings, the ruins, the hauler and the spring.
- **Settings** gathers **Look**, **Time of day** and **Edit the valley**, and says where the data comes from. The top bar keeps the day, your supplies, a dose that's due and **Build**.
- **The Landfall valley artifact in Claude** now reads and acts through your Home Assistant connector, with your consent. It shows the same tasks, doses and readings as this view, and keeps its layout and edit notes in Stimworld.

## 0.22.0

**The valley's clinic runs on your Wellbeing Tracker, and Today in the colony matches Today.**

- **Today in the colony lists what Stimworld's Today lists**: tasks planned or due today, carried over, or in focus, plus what you finished today. Tasks that are only "in progress" in Asana no longer appear. Dose to-dos ("Take Brightleaf") are left to the clinic. If a bank runs out of plots, the extra tasks are still listed, without a building.
- **Task details open in the sidebar**, with a back button at the top left to return to the list. They show where the task came from, its importance, time spent, and whether it's overdue or carried over.
- **The clinic reads your Wellbeing Tracker**: today's doses (taken, due now or later), supplies running low, script alerts and when to see the doctor. It grows with the days you take every dose since the valley began: a timber clinic at 7, a small hospital at 30. A missed day doesn't count, and takes nothing away.
- **A note pops up above the clinic when a dose is due.** Taken logs the dose in Wellbeing, which counts towards the reminder and takes it off the supply. Snooze puts the reminder back 15 minutes, the same as on your phone.

## 0.21.4

- Container homes are painted steel only (rust red, blue, green, grey, white-grey). Tiny houses are dark stained timber, barn red or teal. Neither is a pale yellow any more.

## 0.21.3

- Fixed: a hard vertical seam in the valley's aurora, behind the town.

## 0.21.2

- Container homes in the valley are painted like shipping containers (rust red, blue, green, grey, brown), not a yellow that looked like a lit window.

## 0.21.1

- **The valley can start again.** It counts supplies, days, finished tasks and reclaimed ruins from when it began, not from Stimworld's whole history. Your tasks and their history stay as they are. (`POST /api/game/restart`.)
- Fixed: the valley showed sample stream totals instead of yours, so task homes looked further along than they were.
- The clinic starts as the field tent until the Wellbeing tracker is connected.

## 0.21.0

**Landfall valley, the game view.** Open **Valley** in the side or bottom bar.

- **Your work builds the town.** Finishing a task earns supplies by its importance: low 1, normal 3, high 5, critical 8 (email and to-do list items 1). Every 6 minutes of focus earns 1. A day earns at most 40, so a long day doesn't outrun a steady week.
- **Today's tasks** stand as buildings in their stream's district, from planned to built. Their cards complete, reopen, mark focus and start a pomodoro on the real task.
- **The valley follows Stimworld**: a change made here, on your phone or in Asana updates supplies and readings, and offers to redraw today's tasks.
- **Home Assistant readings**: the battery and solar from the Sigenergy inverter, the forecast, and Dee the vacuum.
- **Your layout and edit notes are kept in Stimworld.** The first visit starts from the layout made in the Claude artifact.
- three.js comes with the app, so the valley needs no internet.

## 0.20.0

- **Fixed: a task due tomorrow morning showed as today.** Asana gives due times in UTC, and the day was read before moving to your timezone, so 9:15am tomorrow in Melbourne counted as today. Due days are now always your local day, for Today, overdue, Asana's "due soon" rule and to-do lists.
- **Focus sits above the schedule** on Today.
- **Add from unplanned**: under Today, open the tasks with no day or week yet and add one with its add button.
- **Coming up this week** includes tasks due this week, not only ones planned for a day.

## 0.19.0

- **Calendar events link to where they can be changed**: Open in Google Calendar opens the event (or that occurrence) to edit there. Other calendars open Home Assistant's calendar. Join has its own camera icon.
- **Items from apps** on a to-do list (Wellbeing's doses and reminders) link to the app from the row, say where they're from, and have **×** to close them: a closed dose counts as skipped in Wellbeing.

## 0.18.0

**Made for your phone.**

- One slim top bar: a Home/Work/Both chip with its menu, search, and the pomodoro. It hides as you scroll down. The add box opens with +.
- Swipe a task right to complete it, left to plan it (Today, At a time today, Tomorrow, Next week, a day). Press and hold to drag.
- An open task is a sheet from the bottom: title and Complete, Pomodoro, Plan first; markers in one sliding row; streams folded to the ones it's in, with Change.
- Week shows one day at a time under a strip of days; swipe across for the next.
- Streams fold to their headers. Plan replaces Wall in the bottom bar.
- Short choices (plan, connect) rise from the bottom. The Home/Work dot is easier to tap.

## 0.17.0

**Plan the day around your meetings, and a calmer screen.**

- **Plan the day** (Today's Schedule, or Ctrl+K): your meetings, your tasks with a time and the free gaps between them in your hours. Drag a task in (or tap it, then a time), **Fill the gaps** in your order, and watch free, planned and to-spare add up. Tasks with a time join the Schedule, with **Start** when their time comes.
- **Estimates**: set one per task, or it comes from Asana's Estimated time, else its Effort, else a 30-minute guess.
- **Ctrl+K**: one box to find a task, go anywhere, switch Home or Work, start a pomodoro, plan the day or add a task.
- **Quieter rows**: status and streams as words, not chips; "Untouched 3 weeks" only for tasks left alone.
- **Streams** with nothing open shrink to one line, still ready to drop on.
- The Home/Work note is now a dot beside the switch: click it for why, and Back to auto.

## 0.16.0

**See what's in the way, in Stimworld.**

- An open Asana task of yours that a task here depends on (or that depends on one) comes in too, even outside your slice, just under the task it's in the way of.
- Someone else's task in the way is read from Asana and shown in the open task: who has it, when it's due, its status, and (tap it) its project and Notes / Next Steps. The row says who you're waiting on, and the map shows it.

## 0.15.0

**Asana matches both ways for notes, subtasks and dependencies.**

- **Notes / Next Steps**: **Edit** in the open task and **Save to Asana**. Tasks without any have **Add Notes / Next Steps**. The description too, if you bring it in.
- **Subtasks**: making one Asana task a subtask of another here moves it in Asana. A subtask you add to an Asana task (in the sheet, the Connect dialog, or `thing > task` in the add box) is made in Asana, assigned to you.
- **Dependencies** between Asana tasks made here are set in Asana.
- Removing one of these asks, then removes it in Asana too. Asana is changed first; if it says no, nothing changes here.

## 0.14.0

**Asana's subtasks, dependencies and notes.**

- Your subtasks of a task that comes in from Asana come in with it, as its subtasks: progress on the row, ticking off goes back to Asana, and they're on the map.
- Asana dependencies between tasks that are both here are dependencies here (Waiting until the other is done, then "Ready to start"). Dependencies on tasks that aren't here are listed in the open task, with a link to Asana.
- Connections from Asana are marked **Asana** and follow it; ones you make here stay.
- **Notes from Asana**: text fields called Notes or Next steps (such as Notes / Next Steps) show in the open task. Choose others, or each task's description too, in Settings → Asana.

## 0.13.1

- A task due at a time shows it: "Due Today 8am". Medication doses from Wellbeing's to-do list come with their time.

## 0.13.0

**Connect tasks to each other.**

- **Subtasks**, **dependencies**, **leads to** (a task or a calendar event) and **linked**. See "Connecting tasks" in the documentation.
- A dependency marks the task Waiting until what it depends on is done, then takes the Waiting off and tells your phone it's ready to start.
- Leading to an event plans the task before the day. Ticking off the last subtask offers to complete the bigger task.
- Connect from the task's **Connect** button, by dragging one task onto another and holding, or by ending a quick add with `> name`.
- Rows show one line about their connections; the task sheet lists them all; **Show the map** draws the web around a task and opens outwards as you tap.

## 0.12.0

**Chores from your appliances.** (Needs a Home Assistant restart to load the integration's new action.)

- `stimworld.add_task` takes a **key** (one open task per appliance: finishing again brings it back to today instead of adding another) and **remind_in** (minutes until a phone reminder with Done and In an hour; reminders due overnight wait until 7:30 am).
- New `stimworld.complete_task` ticks off the open task for a key, for example when the next cycle starts. Its reminder comes off your phone.
- Integration 0.3.0.

## 0.11.0

**Tidier screens: open what you need.**

- **Filter and sort** is one button beside search. It opens the filters and order, says what's on when something is ("Waiting, by priority"), and **Show all, my order** resets.
- **More details** in an open task holds the reminder, link, Asana fields, time logged and history, with a hint of what's inside. Title, notes, streams, importance, day and subtasks stay up top.
- **Settings cards** fold to their name and a one-line summary ("25 min focus, 5 min break, 20 min after 4 rounds"); click to open. Set-up links open the right card.

## 0.10.0

**Less on screen until you want it.**

- **Week: Work days or All week.** The Work view starts on Monday to Friday (your work days); Home and Both on all seven. Remembered for each. A note says when tasks sit on a hidden day.
- **Open one day.** Click a day's name on the board for that day alone: the full schedule beside its planned tasks, with this week's others to drag in. Arrows step through days; Esc goes back to the week.
- Each day on the board shows its first three meetings, then "N more". Multi-day events (leave, blackouts) show once above the board instead of in every column.
- **Today:** finished events fold into "N earlier", and Done today shows the latest three with "Show more".

## 0.9.0

**Plan your week.**

- **Week**, a new view: a column for each day, Monday to Sunday, plus **Any day** this week, and **Not planned yet** underneath. Drag tasks onto days, between them, or back down to unplan them. **Add** under a day adds a task there.
- Each day shows its calendar events and a bar for how much of the working day is meetings.
- Tasks due on a day sit on it until planned; tasks planned earlier and still open sit on today.
- Arrows to other weeks. Calendars are now read for this week and next.
- Keys: 1 Today, 2 Week, 3 Streams, 4 Settings.
- Fixed: on a phone, the filters made every page wider than the screen.

## 0.8.0

- **Open the original from the list.** Every task from Asana, Gmail or Outlook, and any task with a link, has an open button on its row that goes straight to the task or email, with no need to open the task first. Tasks from a Home Assistant to-do list open that list in Home Assistant.
- All-day events from every calendar show on the Schedule's All day line in every view, coloured Home or Work. Timed events still follow the Home/Work switch.

## 0.7.0

**Your calendars on Today, and all of Asana if you want it.**

- **Schedule on Today**: today's events from the calendars you choose, in time order. All-day events on one line, past events faded, the current one highlighted, a red line at now, and tasks due at a time today in their place. **Join** for Teams, Google Meet, Zoom and Webex links.
- **What's on now or next** beside the date.
- **Settings → Calendars**: Home, Work or Off for each Home Assistant calendar. Wrk is Work and Pops is Home to start with. Calendars follow the Home/Work switch like tasks.
- Only titles, times, locations and meeting links are read, every 5 minutes, and kept in memory. Descriptions never are.
- **Asana: All my open tasks.** Bring in everything that's open instead of a slice. Your fields still order them and *Never* still leaves tasks out.

## 0.6.0

**Asana: decide by as many fields as you like.**

- **Fields that decide what you work on** replaces the single Priority score and Status pickers. Tick any number, dropdown or multi-select field (Priority Score, Urgency, Statuses, Spoons…), drag them into order, untick to set one aside, × to remove, **Add a field** for new ones.
- **The first field sorts, the next settles ties**, then most recently changed, then due date. Numbers sort higher or lower first; dropdowns in Asana's option order or reversed.
- **Per field: Always, Maybe or Never** for each value, and which marker it sets. Numbers can bring in tasks at least (or at most) a value. Never always wins.
- **Multi-selects count value by value.** A multi-select Statuses no longer lists "Active, Waiting on collaborator" as its own status: Active matches it. Each value shows how many open tasks have it and how many would come in.
- **Priority** sort on your lists follows the same order.
- Your earlier Asana settings move across on their own.

## 0.5.2

- Recognises Google's "script does not have permission" message as missing Gmail access, and says how to fix it.

## 0.5.1

- **Gmail errors say what really went wrong.** Any web page from Google used to be reported as "Google asked for a sign-in", even when the script was open to Anyone and had actually stopped on an error. Stimworld now tells a sign-in apart from missing Gmail permission or a script error, shows Google's own message, and points to the right step.
- The Gmail script has an **authorize** function to run once from the editor if Google never asked for Gmail access.

## 0.5.0

**Guided setup: connect everything in a few clicks.**

- **Get Stimworld set up**: a checklist on Today for your phone, to-do lists, Gmail, Asana and a first pomodoro. Each item opens its setup and ticks itself off when done. Hide it any time.
- **Settings → Connections** shows everything at a glance (Connected, Not on yet, Needs attention, Not set up) with one button each: set up, fix, fine-tune, or for your phone, **Use *your phone*** in one tap.
- **Gmail, step by step**: copy the script, paste it into Google, publish it (with exactly which two settings to choose and what Google's warning means), paste the address. Stimworld checks it as soon as you paste, says how many starred emails it found, and if something's wrong, says what and takes you back to the right step.
- **Asana, step by step, and no restart**: paste your token straight into Stimworld (checked with Asana on the spot, kept in your Home Assistant). Stimworld suggests your Priority score and Status fields, which Statuses to always bring in and leave out, and a minimum score, all from your own tasks, then shows the count as you adjust. **Disconnect** takes Asana's tasks off your lists.
- Status markers are suggested too (Blocked → Waiting, In progress → In progress).
- The README has step-by-step setup for every connection and a table of fixes for common problems.

## 0.4.0

**Connect Gmail through your own Google script: no password.**

- In Settings → Email, **Copy script**, paste it into a new Google Apps Script project, deploy it as a web app (Execute as: Me, Who has access: Anyone), and paste its address back into Stimworld. That's it: no app password, no restart.
- The script runs as you inside Google. Stimworld calls it every 3 minutes (and straight after you change an email task) to read your starred emails' subject, sender and date, and to unstar, archive or star them again. Nothing in Home Assistant is opened to the internet, and a key unique to your Stimworld, written into the script, stops anyone else using it.
- Already using the app password? Switching keeps every email task, with its history and your own titles. Remove the script's address and Stimworld goes back to the app password.
- Errors say what to fix: a wrong key, an address that isn't a web app, or a deployment that needs a sign-in.

## 0.3.0

**Asana: the slice of your work that matters now, not all of it.**

- **Connect with a personal access token** (app.asana.com/0/my-apps → Create new token), pasted into **asana_token** in the app's Configuration in Home Assistant. Stimworld reads every task assigned to you, but **nothing comes in until you've previewed it and turned it on** in Settings → Asana.
- **Choose the slice.** Pick your Priority score and Status fields, then the rules. An open task comes in when its Status is one you always want, its priority score is high enough, it changed in the last few days, it's due soon, or it's tagged `stimworld`. Statuses you leave out (On hold, say) never come in. The highest scores come first, then the most recently changed, up to a limit (150 to start). The preview shows how many would come in, why, and the top dozen, and updates as you change the rules.
- **How they look here.** Each task shows its priority score, Status, other fields you choose, subtask progress and when it last changed in Asana; the open button takes you to it in Asana. Scores can set High and Critical importance, Statuses can set markers (Blocked → Waiting, say), and projects can go to their own streams.
- **Subtasks** of a task that's in the slice are listed inside it: tick them off in its sheet and they're ticked off in Asana. A subtask whose parent isn't in the slice comes in as "Parent › Subtask".
- **Two-way where it counts.** Completing or restoring a task here does the same in Asana, and changes in Asana (completed, renamed, re-prioritised, new Status) come in within 5 minutes. Your own edits here (title, importance) aren't overwritten. Deleting or archiving an Asana task only hides it here. A task that leaves the slice leaves your lists quietly.
- **Sort lists your way:** My order, Priority, Updated or Due, beside the filters. Drag tasks in My order.

## 0.2.0

**Starred Gmail becomes tasks.**

- **Star an email in Gmail and it becomes a task** in Life admin (change the stream in Settings → Email). The task shows who it's from; the envelope button opens the email in Gmail. Only the subject, sender, date and a link come across: never the email itself.
- **Ticking the task off unstars the email and archives it.** Turn archiving off in Settings → Email if you'd rather keep it in your inbox. Restoring the task stars it again (and puts it back in the inbox). Deleting or archiving the task unstars the email, so it doesn't come back.
- **Unstarring in Gmail** takes the task off your lists; starring it again brings it back, with its history. Renamed tasks keep your name for them.
- Gmail is checked every 3 minutes, straight after you change an email task, and with **Check Gmail now**.
- **Setting up:** in Home Assistant, open Settings → Apps → Stimworld → **Configuration**, add your Gmail address and an app password (Google account → Security → 2-Step Verification → App passwords), save and restart Stimworld. The password stays in Home Assistant's app settings.
- **Outlook, ready for when it's connected:** a new `stimworld.import_email` action turns a flagged email into a task (or takes it off the lists when unflagged), without adding it twice. Flagged Outlook email goes to Admin & meetings by default. The companion integration is now 0.2.0: restart Home Assistant once to get the new action.

## 0.1.2

**Drag a task into another list to change it.**

- **On Today**, drag a task into **Focus** to make it a focus task, into **Today** to plan it for today (it stops being a focus task), into **Done today** to complete it (Undo is in the message), or into **Coming up this week** to plan it for the same day as the task you drop it next to (tomorrow if that list is empty).
- **On Streams**, drag a task into another stream to move it there. It leaves the stream you dragged it from and stays in any others it's in.
- Focus, Today, Done today and Coming up this week always show, so there's somewhere to drop even when they're empty.
- While you drag, the task follows your pointer or finger and a dashed gap shows where it will land.

## 0.1.1

**Drag any task to reorder it, anywhere.**

- Every open task, on Today, Streams and the wall view, now has a drag handle (⠿) on the right. Drag it up or down; the other tasks slide apart to show where it will land. The new order is saved, and is the same order everywhere.
- **On a phone or tablet**, drag the handle with your finger; the rest of the list still scrolls as usual. **With a mouse**, you can also drag the task itself.
- Dragging near the top or bottom of the screen scrolls the page. Esc puts the task back where it was.
- Alt + ↑ or ↓ still moves the selected task one place.

## 0.1.0

**First version: home and work tasks in one place.**

- **Material Design 3**, with light and dark themes. Each side has its own colour scheme, generated with Material's colour tools: timber for Home, teal for Work, eucalyptus for Both, and an almost colourless one during pomodoro breaks. Roboto type, Material Symbols icons, a navigation rail (a navigation bar on phones), segmented buttons, chips, a side sheet for tasks and a snackbar with Undo.
- **Dark mode** follows Home Assistant's theme by default. Choose Light or Dark in Settings → Appearance, with the sun and moon button at the top right, or press D.

- **Home / Work / Both switch** at the top, which recolours the whole app. Auto shows Work at your work zone, Both when you're home during working hours (9 to 5, Monday to Friday by default), and Home in the evenings, at weekends and on public holidays from your holidays calendar. Picking one by hand lasts until auto would next change. Keys H, W, B, and A for auto.
- **Streams** group tasks: Chores, Shopping, Homelab, Home projects, Life admin and Personal at home; Projects, Development, Design, Support & BAU, and Admin & meetings at work. A task can sit in several streams, with one starred as its main stream. Rename, recolour, reorder, add or archive streams in Settings.
- **Today** shows focus tasks, work carried over from earlier days (with how many working days), the rest of today, what's done, and what's coming up this week.
- **Quick add**: `Replace filters #chores ! tomorrow` puts it in Chores, marks it high and plans it for tomorrow.
- **The task panel**: notes, streams, importance, planned day, phone reminder and link, with Focus, In progress, Waiting, Watching and Ongoing markers. Edits are kept while the screen updates, and saving over a change made in another window is refused rather than lost.
- **Undo** for complete, archive and delete, from the snackbar or the top bar, for 10 minutes. A completed task can be restored at any time.
- **Pomodoro and timer**: 25 minutes of focus, 5 minute breaks and a 20 minute break after every 4th round, with phone notifications whose buttons start the next round or skip. The screen goes grey during breaks. A plain timer counts up instead. Time on each task is logged.
- **Home Assistant to-do lists**: Shopping is kept in step with `todo.shopping_list` and Homelab with `todo.haos_list`, both ways. Link any stream to any list in Settings.
- **Wall view** for a tablet or a display: the time, today's tasks and the timer, in large type.
- **Companion integration**: a Context sensor and a Show select; Timer, Timer ends and Time logged today sensors; Home tasks today and Work tasks today; Start pomodoro, Pause or resume, Skip and Stop buttons; Home tasks and Work tasks to-do lists that Assist can add to and tick off; and the `stimworld.add_task`, `stimworld.set_context` and `stimworld.timer` actions. Events `stimworld_timer` and `stimworld_context` let automations react.
