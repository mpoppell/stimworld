# Doses and reminders on the calendar

Pops, 29 December 2026. Short design (a small project).

## Why

Looking back on a day, Pops wants to see when each dose was due and whether he took it, and the reminders he got (the laundry, the dishwasher), without a line for every repeat. Looking ahead, the day's doses show when they're due.

## What

- **Moments, not blocks.** Doses and reminders are moments on the Schedule, like a due task: a row in List, a small marker in Hours (in the tasks lane, taking no room). Week's day columns show the markers too (Hours on). Tapping one opens the medicine or the task.
- **Doses:** one per dose, at its due time, with what happened: "taken 8:12 AM", "skipped", "missed", "due" or "later". From Health's doses (health.db), for the last 35 days and today.
- **Reminders:** one per reminded task, at its **first** reminder only (later reminders and snoozes are left out), with "done 3:02 PM", "done Wed", or "not done yet". In Hours, a thin line runs from the first reminder to when it was done (to now while it isn't). A reminder set for later today shows at its time, "later". Every task with a reminder counts, the automated ones (laundry, dishwasher) and ones set by hand.
- **Nothing new is stored.** The first reminder comes from the task's history ("reminded"), its finish from completed_at; doses from health.db.

## Rules

- Doses go only to Everything accounts (Health), stay in Stimworld, and never reach Home Assistant's entities or calendars.
- A reminder goes where its task goes (`Viewer.filter_state`); a Health task reads "A task" to anyone else, as everywhere.

## Approaches

1. **Server sends the moments, the screens draw them (picked).** `S.reminders` from the task history; doses in the Health part of the state, which only Everything accounts get. Drawn by the Schedule (List and Hours) like worked records.
2. Draw doses from today's Health doses only. Less work, but nothing to look back on.
3. A separate "Moments" lane or page. More room, but away from the day they belong to.

## Left to the builder

- Icons (`medication`, `notifications`) and the marker's look, from the theme.
- How several moments at the same minute sit together in Hours.
