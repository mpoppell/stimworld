# Stimworld: decisions and roadmap

Stimworld adapts the "Personal work hub with a game mode" design brief (Eden) into a Home Assistant app. This page records how the brief's open decisions were settled, where Stimworld departs from the brief, and what comes next.

## Decisions (December 2026)

| Brief question | Decision |
| --- | --- |
| Platform | A Home Assistant app (formerly add-on) on HAOS, in the sidebar through ingress, plus a companion integration that adds entities, to-do lists and actions. Same pattern as Wellbeing Tracker. |
| Devices | Desktop through the HA sidebar; phone through the Companion app (actionable notifications); voice through Assist (the Home and Work to-do lists); a wall or desk display (wall view); remote access through HA's own remote access, since everything goes through ingress. |
| Home and work | Every stream belongs to Home or Work. A switch shows Home, Work or Both. Auto: Work at `zone.work`; Both when at home 9 to 5 on weekdays; Work when elsewhere during those hours; Home otherwise and on days in `calendar.holidays_in_australia`. A manual choice holds until auto changes. |
| Streams | Home: Chores, Shopping (`todo.shopping_list`), Homelab (`todo.haos_list`), Home projects, Life admin, Personal. Work: Projects, Development, Design, Support & BAU, Admin & meetings. All editable in the app. |
| Time | A per-task timer and a pomodoro (25 / 5 / 20 after 4 rounds). No sessions, cost centres or timesheet for now. |
| Game mode and rewards | Plain view first. Game view later, once the plain view is in daily use. |
| Name | Stimworld. |
| Design | Material Design 3, light and dark. A generated colour scheme per side (Home, Work, Both) and a near-grey one for breaks. Follows Home Assistant's theme unless set by hand. |

## Where Stimworld departs from the brief

- **Several streams per item.** The brief gives each item one stream. Here an item can sit in any number, with one starred as its main stream (its colour, and later its slot in the game). Its contexts come from its streams.
- **Context** is a fourth axis next to stream, domain and task type. Domain and task type aren't built yet; context covers what they were mostly for at this stage.
- **Focus clears overnight** rather than at the end of a session, because there are no sessions yet.
- **Home Assistant to-do lists sync directly** (the app calls `todo.get_items` and friends), not through feed files. Feeds come in with the first outside source (see below); the to-do sync keeps the feed rules that matter: first read is a baseline, identity by uid, a change log, our changes don't bounce back.
- **Delete** is soft for the undo window: the item is hidden at once and removed from its to-do list; Undo puts it back on the list.

## Roadmap

Each step is usable on its own.

1. ✅ **0.1**: tasks, streams (several per task), Home / Work / Both with auto switching, Today and Streams views, task panel, undo, priority order by drag, pomodoro and timer with phone notifications, two-way to-do list sync, wall view, companion integration.
2. ✅ **0.2**: starred Gmail as tasks (IMAP, two-way: done = unstar and archive); `stimworld.import_email` for Outlook.
3. ✅ **0.3**: Asana: a previewed slice of your assigned tasks by Status, priority score, recent changes, due dates and a tag; subtasks inside their parents; two-way completion; sort by priority, updated or due.
4. ✅ **0.4**: Gmail through your own Google Apps Script (no password, outbound only); app password kept as a fallback.
5. **Outlook**: pick the route your work allows (Microsoft 365 connector with a scheduled job, Power Automate, or Graph with IT approval), then send flagged emails through `import_email`.
6. **Calendars** ✅ (0.7): chosen calendars as a Schedule on Today, in time order with a line at now. ✅ (0.44): Work meetings pause focus rounds and hold back the next one.
7. **HA-triggered chores**: an automation calls `stimworld.add_task` (filter due, washer finished, battery low). Add a blueprint and "repeat every N days" chores.
8. **Week view** ✅ (0.9): day columns with each day's events and meeting load, Any day, Not planned yet, carry-over onto today.
9. **Jira**, if needed, the same way as Asana.
10. **Checklists and progress notes** on tasks; a daily note.
11. **Dashboard card** for HA dashboards: today's list and the timer, without opening the app.
12. **Game view** ✅ (0.21): Landfall valley, under Valley. Done tasks and focus time earn supplies (capped each day) to build the town; tasks, streams, meetings and Home Assistant readings drive what you see. Next: the Wellbeing tracker for doses and supplies, then defence.
