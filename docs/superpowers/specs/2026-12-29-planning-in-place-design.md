# Planning in place

Pops, 29 December 2026. Approved approach: 1, built from parts the app already has.

## Why

Planning a day happens in a pop-up (Planner) with its own task cards and its own dragging, apart from the Schedule it changes. Pops wants to plan where the Schedule already is, see tasks drop in as he drags them, have Focus tasks placed without asking, and have the time he actually worked stay on the calendar. Today a stopped pomodoro leaves nothing behind: "Move the rest" moves the untimed block on, so UAT's 35 minutes vanished.

## Goals

1. **Plan the day opens in the Day view, not a pop-up.** On Today and on a day of the Week, the Plan button turns the Schedule into planning: the Schedule shows Hours, and the day's task lists slide in to its right. Done closes them. The Planner pop-up and its own card style are removed.
2. **Drag with a live preview.** While a task is held over the Schedule, a ghost block shows where it would land and for how long, in Hours (as now) and in List (a line between the rows it would sit between, with the time it would get). Letting go gives it that time. This works whenever a task list and the Schedule are on screen together, not only while planning.
3. **Focus tasks place themselves.** A task put in Focus today with no time is given the next free gap of today that fits its estimate (30 min when it has none), after now, between meetings and other blocks. If no gap fits today it stays in Focus with no time, and nothing else is moved.
4. **Worked records.** Every stretch of a timer or pomodoro on a task shows on that day's Schedule as a fixed block: the task's name, its real start and end, and "worked 35 min". It looks like a done block, can't be dragged or stretched, and tapping it opens the task. Breaks are not shown. A running stretch grows as time passes.
5. **Stopping keeps what was worked.** Stopping or pausing an unfinished task takes its planned time off (it stays in Focus) and leaves its worked records. "Move the rest" never moves a task that has been worked on today.
6. **Schedule rows act like task rows.** A task in the Schedule's List has the same buttons as in a task list: complete, start, Open in Asana (or its other link), Move to tomorrow.
7. **One way to write lengths.** `minutes()` writes "45 min", "1 h", "1 h 30 min" everywhere.

## Not part of this

- The Week page's other columns, Month and agenda, except that worked records also count as done-style blocks in the Week's day columns.
- Planning several days at once.
- Changing worked records by hand (editing, deleting, adding past time).
- How the weekly replay counts time: it already uses `time_entries`, which worked records are drawn from.

## Must not happen

- The Day view looks different when not planning. Planning mode must leave nothing behind once Done is pressed.
- A drag that drops somewhere other than where the ghost showed.
- Focus auto-placing moving anything already placed by hand, or placing into the past.
- A worked record disappearing because its task was moved, finished, reopened or taken out of Focus.
- Worked records showing tasks an account isn't allowed to see.

## Approaches considered

1. **Planning as a mode of the Day view, from existing parts (picked).** Schedule in Hours on the left, the page's own TaskSections on the right, the existing drag system (`state/drag`, zones `time:<day>`) with a new List zone. One look and one drag system for planning and for everyday use.
2. **The Planner's contents inline.** Quicker, but keeps a second task card style and a second drag system for the same job.
3. **Schedule always droppable, no planning mode.** Doesn't give Plan the day in the view, and needs tasks beside the Schedule all the time, against keeping the Day view clean.

## How it fits what's there

- `organisms/Planner.tsx` (pop-up) and its use from `Schedule.tsx` (`openPlanner`, `state/dialogs`) go. Its sums stay in `state/plan` and `state/planner`: Fill the gaps and Clear the plan move into the planning header.
- Today (`pages/Today.tsx`) and WeekDay (`pages/WeekDay.tsx`) both show `<Schedule>`. Planning is a `ui` flag (`ui.planning: day | null`, in `state/store.ts`) so either page can lay out Schedule and lists side by side. On a phone (599 px and under) the lists go under the Schedule instead of beside it.
- The lists while planning: Focus, Today, Carried over, then the rest of the open tasks for that context, the same TaskSections Today uses. On a Week day, "Today" means that day.
- Drag: `state/drag` already gives zones and pointer positions. Hours already previews. List gets a zone `list:<day>` and a ghost line; the time given is halfway between the two neighbours' times, snapped to 5 minutes, or straight after the one above when it has a length.
- Worked records come from `time_entries` (item, start, end, kind). The server adds them to the state it sends: `worked: [{item_id, start, end}]` for the days on screen, filtered through `Viewer.filter_state` like the tasks they belong to.
- Starting (my call): as now, `_focus_on_start` moves the task's block to start now, even if it was planned for later. Working on it early means the later slot is used up.
- While a task is timed, its worked record takes the place of its planned block (my call): one growing block, not two overlapping.
- Stopping or pausing (my call): `timer_action` stop/pause on an unfinished task clears its `planned_time` and keeps Focus. No new column is needed, since starting always sets the time. The end of a pomodoro round into its break counts as nothing: the block keeps growing through the round and the break is not drawn. Starting again draws a new worked record from that moment.
- "Move the rest" (`engine/moving.py`, `to_move`) skips any task with a `time_entries` row started today.
- Focus placing (my call) runs on the server when a task enters Focus without a time, so it works from voice and the phone too. It doesn't run again after a stop or pause, so a stopped task doesn't jump. It uses the hours of the task's own context (Home or Work, or the current mode for Both) and counts every placed task and meeting of the day as busy, whatever its context. The client's Fill the gaps (`state/plan.dayPlan`) is changed to use the same rule, so both agree.
- Planning a day that isn't today (my call): Focus is today's only, so the lists are that day's tasks, Carried over and the rest, with no Focus section. Dropping onto that day's Schedule sets its day and time and leaves Focus alone.
- Worked records and access (my call): they follow their task exactly. They show in the same Home/Work context as the task and only to accounts that can see the task. A record whose task has been deleted (`item_id` null) isn't shown.

## Left to the builder

- The ghost's exact look, from the theme and tokens.
- Where Done and the planning header sit, as long as the Day view outside planning is unchanged.
- How the List ghost reads time when both neighbours have no length.
- Gallery examples and test file split.

## Changes after the first build (Pops, 29 December, evening)

1. **A Day | Plan switch replaces Plan the day and Done.** It sits in the day's heading, beside the arrows, on Today and every other day (under the date on a phone). Plan is planning mode; Day is the Day view as before. Planning's header keeps Fill the gaps and Clear the plan. The phone's Plan tab lands on Plan.
2. **Focus tasks stay in the next free gap until completed or moved.** Each minute, a Focus task that Stimworld placed itself, and whose time has passed without being started, moves to the next free gap after now. A task placed by hand stays where it was put. The task being timed is left alone. A Focus task stopped before it's finished goes straight back into the next free gap (this replaces "a stopped task doesn't jump"). If nothing fits today, it stays untimed. Stimworld remembers which tasks it placed (and at what time) for the day; a different time means it was moved by hand, so it's left alone from then on.
3. **One worked block per session.** Worked stretches of the same task join into one record when the gap between them is no longer than the pomodoro's long break. A meeting pause or a stop longer than that starts a new record. A joined record runs from the first start to the last end and says how long was actually worked (breaks left out).
