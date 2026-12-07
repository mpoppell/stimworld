# Changelog

## 0.1.0

**First version: home and work tasks in one place.**

- **Home / Work / Both switch** at the top, which recolours the app. Auto shows Work at your work zone, Both when you're home during working hours (9 to 5, Monday to Friday by default), and Home in the evenings, at weekends and on public holidays from your holidays calendar. Picking one by hand lasts until auto would next change. Keys H, W, B, and A for auto.
- **Streams** group tasks: Chores, Shopping, Homelab, Home projects, Life admin and Personal at home; Projects, Development, Design, Support & BAU, and Admin & meetings at work. A task can sit in several streams, with one starred as its main stream. Rename, recolour, reorder, add or archive streams in Settings.
- **Today** shows focus tasks, work carried over from earlier days (with how many working days), the rest of today, what's done, and what's coming up this week.
- **Quick add**: `Replace filters #chores ! tomorrow` puts it in Chores, marks it high and plans it for tomorrow.
- **The task panel**: notes, streams, importance, planned day, phone reminder and link, with Focus, In progress, Waiting, Watching and Ongoing markers. Edits are kept while the screen updates, and saving over a change made in another window is refused rather than lost.
- **Undo** for complete, archive and delete, for 10 minutes. A completed task can be restored at any time.
- **Pomodoro and timer**: 25 minutes of focus, 5 minute breaks and a 20 minute break after every 4th round, with phone notifications whose buttons start the next round or skip. The screen goes grey during breaks. A plain timer counts up instead. Time on each task is logged.
- **Home Assistant to-do lists**: Shopping is kept in step with `todo.shopping_list` and Homelab with `todo.haos_list`, both ways. Link any stream to any list in Settings.
- **Wall view** (Settings → More) for a tablet or a display: the time, today's tasks and the timer, in large type.
- **Companion integration**: a Context sensor and a Show select; Timer, Timer ends and Time logged today sensors; Home tasks today and Work tasks today; Start pomodoro, Pause or resume, Skip and Stop buttons; Home tasks and Work tasks to-do lists that Assist can add to and tick off; and the `stimworld.add_task`, `stimworld.set_context` and `stimworld.timer` actions. Events `stimworld_timer` and `stimworld_context` let automations react.
