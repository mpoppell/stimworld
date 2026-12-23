# Component map

Written by `npm run map` in `stimworld/web`. Don't edit it by hand. Paths start from `stimworld/web/src/`.

## The app: state

- **agenda** `app/state/agenda.ts`: a day's calendar events, with the tasks that have a time among them. Uses dates, estimates, filters, store, types. Used by Schedule, Today, facts, plan.
- **api** `app/state/api.ts`: asking the server for something (api), or changing something and showing the result (act). Uses store, toast. Used by SetupCard, TaskList, Wall, live, tasks, timer, water.
- **dates** `app/state/dates.ts`: today, days and lengths of time, in words. Uses store. Used by Schedule, Today, Wall, agenda, estimates, facts, filters, plan, tasks, timer.
- **estimates** `app/state/estimates.ts`: times of day as minutes since midnight, and how long a task should take. Uses dates, types. Used by agenda, facts, plan.
- **facts** `app/state/facts.ts`: the short facts under a task's title: how pressing it is, its day, where, its stream and what it's connected to. Uses agenda, dates, estimates, filters, names, things, types. Used by TaskRow, TaskList.
- **filters** `app/state/filters.ts`: which tasks to show, in what order, and which marker gives a task its coloured edge. Uses dates, store, types. Used by TaskList, Streams, Today, Wall, agenda, facts, plan.
- **links** `app/state/links.ts`: deciding whether an address is safe to tap. Used by Button, IconButton, Tag, TaskList, tasks.
- **live** `app/state/live.ts`: keeping the screen up to date while it's open, whichever device or app made the change. Uses api, store.
- **names** `app/state/names.ts`: the names of things you choose from: markers, filters, orders, importance, days and pages. Uses types. Used by Schedule, StreamColumn, Streams, Today, Wall, facts.
- **plan** `app/state/plan.ts`: how full a day is: its working hours, meetings, tasks with a time, and what's still free. Uses agenda, dates, estimates, filters, store, types. Used by Schedule.
- **saved** `app/state/saved.ts`: small choices kept on this device, such as light or dark. Used by store, theme.
- **screen** `app/state/screen.ts`: knowing whether this is a phone, for the few places that work differently there. Used by StreamColumn.
- **store** `app/state/store.ts`: the one copy of the data from the server (S) and of what's chosen on screen (ui), and telling the screen when they change. Uses saved, toast, types. Used by Schedule, SetupCard, StreamColumn, TaskList, TaskSection, CurrentPage, Streams, Today, Wall, agenda, api, dates, filters, live, plan, tasks, theme, things, timer.
- **tasks** `app/state/tasks.ts`: what a task's own buttons do: finish it, bring it back, put it on today, or open where it came from. Uses api, dates, links, store, toast, types. Used by TaskRow, TaskList.
- **theme** `app/state/theme.ts`: light or dark: chosen here, or following Home Assistant, or else the device. Uses saved, store.
- **things** `app/state/things.ts`: finding the home's places and things by number, and saying where one is. Uses store, types. Used by facts.
- **ticks** `app/state/ticks.ts`: drawing a component again every so often, for clocks and "in 5 min". Used by Schedule, Today, Wall.
- **timer** `app/state/timer.ts`: the pomodoro and plain timer: starting it, what it's for, and how long is left. Uses api, dates, store, types. Used by Schedule, SetupCard, TaskList, Wall.
- **toast** `app/state/toast.ts`: the short message at the bottom of the screen, such as "Completed", with an Undo or another button. Used by api, store, tasks, water.
- **types** `app/state/types.ts`: the shape of everything the server sends, as in GET api/state. Used by StreamColumn, StreamPill, TaskList, TaskSection, CurrentPage, Today, agenda, estimates, facts, filters, names, plan, store, tasks, things, timer.
- **water** `app/state/water.ts`: today's water from the Wellbeing Tracker, and adding a glass. Uses api, toast. Used by WaterMeter, Today.

## The app: atoms

- **Button** `app/atoms/Button.tsx`: anything you press that has words on it. With an `href` it's a link that looks like one. Uses links, Icon. Used by Toast, WaterMeter, Schedule, SetupCard, StreamColumn, TaskSection, Today, Wall.
- **Dot** `app/atoms/Dot.tsx`: the round spot of colour that stands for a stream, or for Home or Work. Used by Tag, TaskRow, StreamColumn, StreamPill.
- **Hint** `app/atoms/Hint.tsx`: what to say where a list is empty. Used by Schedule, StreamColumn, TaskSection, Wall.
- **Icon** `app/atoms/Icon.tsx`: one of Stimworld's icons, in the colour of the text around it. Used by Button, IconButton, Tick, ScheduleRow, TaskRow, WaterMeter, Schedule, SetupCard, StreamColumn, StreamPill, Streams.
- **IconButton** `app/atoms/IconButton.tsx`: a round button with only an icon on it, where words wouldn't fit. With an `href` it's a link. Uses links, Icon. Used by TaskRow, Schedule, StreamColumn, StreamPill.
- **SectionTitle** `app/atoms/SectionTitle.tsx`: the small coloured heading over a list or a part of a page. Used by Schedule, TaskSection.
- **Tag** `app/atoms/Tag.tsx`: a small outlined label, such as an all-day event or a stream. Uses links, Dot. Used by Schedule.
- **Tick** `app/atoms/Tick.tsx`: the round box that finishes a task, or brings back a finished one. Uses Icon. Used by TaskRow.

## The app: molecules

- **ScheduleRow** `app/molecules/ScheduleRow.tsx`: one line of a day's schedule: when, what, and a button to join or start it. Uses Icon. Used by Schedule.
- **TaskRow** `app/molecules/TaskRow.tsx`: one task in a list: its tick, title, facts and buttons. Uses Dot, Icon, IconButton, Tick, facts, tasks. Used by TaskList.
- **Toast** `app/molecules/Toast.tsx`: the short message at the bottom of the screen, with at most one button. Uses Button.
- **WaterMeter** `app/molecules/WaterMeter.tsx`: how much water you've had today, against the day's goal, with a button to add some. Uses Button, Icon, water. Used by Today.

## The app: organisms

- **Schedule** `app/organisms/Schedule.tsx`: a day's events and the tasks with a time, in order, with a line at now. Uses Button, Hint, Icon, IconButton, SectionTitle, Tag, ScheduleRow, agenda, dates, names, plan, store, ticks, timer. Used by Today.
- **SetupCard** `app/organisms/SetupCard.tsx`: the short list on Today of what's worth setting up first. Uses Button, Icon, api, store, timer. Used by Today.
- **StreamColumn** `app/organisms/StreamColumn.tsx`: one stream on the Streams page: its tasks, and a place to drop others. Uses Button, Dot, Hint, Icon, IconButton, names, screen, store, types, TaskList. Used by Streams.
- **StreamPill** `app/organisms/StreamPill.tsx`: a stream with nothing open, on one line: still a place to drop a task or add one. Uses Dot, Icon, IconButton, types, TaskList. Used by Streams.
- **TaskList** `app/organisms/TaskList.tsx`: a list of tasks that can be opened, finished, timed, dragged and swiped. Uses TaskRow, api, facts, filters, links, store, tasks, timer, types. Used by StreamColumn, StreamPill, TaskSection, Today, Wall.
- **TaskSection** `app/organisms/TaskSection.tsx`: a titled list of tasks on a page, such as Focus or Coming up this week. Uses Button, Hint, SectionTitle, store, types, TaskList. Used by Streams, Today.

## The app: pages

- **CurrentPage** `app/pages/CurrentPage.tsx`: showing the page the address asks for. Uses store, types, Streams, Today, Wall.
- **Streams** `app/pages/Streams.tsx`: every stream side by side, with its tasks. Uses Icon, StreamColumn, StreamPill, TaskSection, filters, names, store. Used by CurrentPage.
- **Today** `app/pages/Today.tsx`: the day: focus tasks, the schedule, what's planned, what's done and what's coming. Uses Button, WaterMeter, Schedule, SetupCard, TaskList, TaskSection, agenda, dates, filters, names, store, ticks, types, water. Used by CurrentPage.
- **Wall** `app/pages/Wall.tsx`: today's tasks and the timer in big letters, for a screen on the wall. Uses Button, Hint, TaskList, api, dates, filters, names, store, ticks, timer. Used by CurrentPage.
