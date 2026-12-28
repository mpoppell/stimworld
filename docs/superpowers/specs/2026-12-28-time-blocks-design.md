# Time blocks that track themselves

Roadmap #12, reshaped by Pops on 28 Dec 2026. The roadmap line was "planned time blocks written to your calendar"; Pops doesn't want Work, Google or any outside calendar touched for now. Instead the blocks live in Stimworld's own Calendar, and a block's task tracks its own time.

## Intent
Plan the day by dragging tasks onto times, then let the plan run: Stimworld asks when each block is due, times the task once you say Start, and keeps the rest of the day's plan honest as things run long. Success: a day planned in a minute, time logged without starting timers by hand, and a calendar that shows what's really next.

## Goals
- Drag any task (with or without a time or estimate) onto a time in Calendar Day or Week. It gets that start time; a task with no estimate gets a 30-minute block. Stretch a block by its bottom edge to change the estimate.
- When a block's time comes, ask first: a notification on the phone and in the open app, "<task> starts now", with **Start** and **Skip**.
- **Start** times the task with a pomodoro on that task (Pops's choice, 28 Dec): rounds and breaks as in the pomodoro settings, round after round, until the task is completed. Timing doesn't stop at the block's end.
- Timing pauses for a meeting and resumes when the meeting ends (the existing meeting pause, check_meeting_pause). For a work task it stops at the end of working hours (settings work_end on a working day); the next work day, the same Start · Skip question comes again at the start of the day.
- While a task is still being timed, later blocks that day move back as a group, keeping order and lengths, so the next one starts when you finish. A block pushed into a meeting jumps past it. A work block pushed past the end of working hours moves to the start of the next work day, ahead of what's planned there (Claude's call, not objected to); a home block pushed past midnight moves to the next day.
- Completing the timed task brings the next block's question straight away if its time has come; if you finished early, the question offers "Next: <task> at <time>: Start now · Wait" and blocks don't pull earlier.
- **Skip** sends that task to the end of the day's queue (after the last block, same length), where it's asked again in turn. A skipped block past the end of work hours moves as above.
- No answer: nothing is timed; the block stays where it is until something moves it.

## Non-goals
- Writing to Work (Outlook), Google or any other outside calendar. Reading them stays as now.
- Pulling blocks earlier when you finish early.
- Timing two tasks at once.

## Anti-goals
- Logging time you didn't spend: nothing is timed without a Start.
- A plan that lies: a block on screen is where the task will really happen, as far as Stimworld knows.

## Constraints
- Home Assistant calendars can't be edited by Stimworld for this; nothing is written to them.
- One timer at a time (app/timer.py). A pomodoro or plain timer already running when a block's time comes counts as "still being timed": later blocks move back.
- Privacy: a block is a task's planned_day + planned_time + estimate; who may see or change it follows the task (Viewer). Notifications follow the existing rules (notify targets; nothing marked Health goes to Home Assistant's own side: a Health task's notification names no task).
- Server files under 20 KB; screens follow AGENTS.md.

## Approaches
1. **The server runs the queue (chosen).** The engine's minute tick knows each day's blocks, asks, shifts and times. Works with Stimworld closed and on every device.
2. The open screen runs it: nothing happens when Stimworld is closed and no phone notifications; ruled out against "ask first".
3. A Home Assistant automation per block: clutters Home Assistant, drifts out of step when blocks move; ruled out.

## Releases
1. **The grid.** Calendar Day and Week show hours down the side with meetings drawn in, and tasks with a time as blocks. Drag a task onto a time (from the day's list, Unplanned, or another block); 30 minutes when it has no estimate; drag the bottom edge to stretch. Phone: tap a task, then tap a time (the planner's tap-to-place).
2. **The queue.** Asking (notification + in-app banner with Start · Skip), timing with the existing timer, shifting later blocks, Skip to the end, rolling over past work hours, and "Next: … Start now · Wait" on finishing early.

## Calls made by Claude (for Pops to check)
- One queue for the day, home and work blocks together in time order; a block asks whatever Home/Work mode you're in.
- The queue runs for the household's notify targets; an Assigned account's tasks don't start a queue of their own.
- The end of work hours stops only work tasks; home blocks after it carry on.
- On a phone, Week shows one day's grid at a time, swiping between days.

## Left to the builder
The grid's hour range and zoom (the planner's range is a good start), how blocks look (follow the theme and the planner), the exact notification wording, where the queue's code lives (a new engine part, one job), and how a moved block is recorded (planned_time and planned_day changes, so the replay counts the slip).
