# Component map

Written by `npm run map` in `stimworld/web`. Don't edit it by hand. Paths start from `stimworld/web/src/`.

## The app: state

- **agenda** `app/state/agenda.ts`: a day's calendar events, with the tasks that have a time among them. Uses dates, estimates, filters, store, types. Used by Schedule, Today, facts, plan.
- **api** `app/state/api.ts`: asking the server for something (api), or changing something and showing the result (act). Uses store, toast. Used by ContextSwitch, QuickAdd, SetupCard, TaskList, TimerControls, Wall, live, quick, tasks, timer, undo, water.
- **dates** `app/state/dates.ts`: today, days and lengths of time, in words. Uses store. Used by QuickAdd, Schedule, TimerControls, Today, Wall, agenda, estimates, facts, filters, plan, quick, route, tasks, timer, undo.
- **estimates** `app/state/estimates.ts`: times of day as minutes since midnight, and how long a task should take. Uses dates, types. Used by agenda, facts, plan.
- **facts** `app/state/facts.ts`: the short facts under a task's title: how pressing it is, its day, where, its stream and what it's connected to. Uses agenda, dates, estimates, filters, names, things, types. Used by TaskRow, TaskList.
- **filters** `app/state/filters.ts`: which tasks to show, in what order, and which marker gives a task its coloured edge. Uses dates, store, types. Used by TaskList, Streams, Today, Wall, agenda, facts, plan.
- **links** `app/state/links.ts`: deciding whether an address is safe to tap. Used by Button, IconButton, Tag, TaskList, tasks.
- **live** `app/state/live.ts`: keeping the screen up to date while it's open, whichever device or app made the change. Uses api, store, timer.
- **names** `app/state/names.ts`: the names of things you choose from: markers, filters, orders, importance, days and pages. Uses types. Used by AppBar, ContextSwitch, Finder, QuickAdd, Schedule, StreamColumn, Streams, Today, Wall, facts, route.
- **plan** `app/state/plan.ts`: how full a day is: its working hours, meetings, tasks with a time, and what's still free. Uses agenda, dates, estimates, filters, store, types. Used by Schedule.
- **quick** `app/state/quick.ts`: the "Add a task" box: what's typed in it, whether a phone shows it, and adding the task. Uses api, dates, store, toast, types. Used by Finder, Navigation, QuickAdd, StreamColumn, StreamPill, Toolbar.
- **route** `app/state/route.ts`: turning the address, such as #/week/2026-12-24, into the page to show. Uses dates, names, store.
- **saved** `app/state/saved.ts`: small choices kept on this device, such as light or dark. Used by Finder, QuickAdd, store, theme.
- **screen** `app/state/screen.ts`: knowing whether this is a phone, for the few places that work differently there, and noticing a click elsewhere. Used by AppBar, ContextSwitch, StreamColumn.
- **store** `app/state/store.ts`: the one copy of the data from the server (S) and of what's chosen on screen (ui), and telling the screen when they change. Uses saved, toast, types. Used by AppBar, ContextSwitch, Finder, Navigation, QuickAdd, Schedule, SetupCard, StreamColumn, TaskList, TaskSection, TimerControls, Toolbar, App, CurrentPage, Streams, Today, Wall, agenda, api, dates, filters, live, plan, quick, route, tasks, theme, things, timer, undo.
- **tasks** `app/state/tasks.ts`: what a task's own buttons do: finish it, bring it back, put it on today, or open where it came from. Uses api, dates, links, store, toast, types. Used by TaskRow, TaskList.
- **theme** `app/state/theme.ts`: light or dark: chosen here, or following Home Assistant, or else the device. Uses saved, store. Used by AppBar.
- **things** `app/state/things.ts`: finding the home's places and things by number, and saying where one is. Uses store, types. Used by facts.
- **ticks** `app/state/ticks.ts`: drawing a component again every so often, for clocks and "in 5 min". Used by AppBar, Schedule, TimerControls, Today, Wall.
- **timer** `app/state/timer.ts`: the pomodoro and plain timer: starting it, what it's for, and how long is left. Uses api, dates, store, types. Used by Schedule, SetupCard, TaskList, TimerControls, App, Wall, live.
- **toast** `app/state/toast.ts`: the short message at the bottom of the screen, such as "Completed", with an Undo or another button. Used by api, quick, store, tasks, water.
- **types** `app/state/types.ts`: the shape of everything the server sends, as in GET api/state. Used by StreamColumn, StreamPill, TaskList, TaskSection, CurrentPage, Today, agenda, estimates, facts, filters, names, plan, quick, store, tasks, things, timer.
- **undo** `app/state/undo.ts`: taking back the last change, for as long as the server still can. Uses api, dates, store. Used by AppBar.
- **water** `app/state/water.ts`: today's water from the Wellbeing Tracker, and adding a glass. Uses api, toast. Used by WaterMeter, Today.

## The app: atoms

- **AddButton** `app/atoms/AddButton.tsx`: the big square + that starts a new task. Uses Icon. Used by Navigation.
- **Button** `app/atoms/Button.tsx`: anything you press that has words on it. With an `href` it's a link that looks like one. Uses links, Icon. Used by TimerTile, Toast, WaterMeter, ContextSwitch, Finder, Schedule, SetupCard, StreamColumn, TaskSection, TimerControls, Today, Wall.
- **Chip** `app/atoms/Chip.tsx`: a small button to choose or take away one of several things, such as a filter or a stream. Uses Dot, Icon. Used by Finder.
- **Dot** `app/atoms/Dot.tsx`: the round spot of colour that stands for a stream, or for Home or Work. Used by Chip, Tag, TaskRow, StreamColumn, StreamPill.
- **Hint** `app/atoms/Hint.tsx`: what to say where a list is empty. Used by Schedule, StreamColumn, TaskSection, Wall.
- **Icon** `app/atoms/Icon.tsx`: one of Stimworld's icons, in the colour of the text around it. Used by AddButton, Button, Chip, IconButton, Segments, Tick, PageLink, ScheduleRow, TaskRow, WaterMeter, ContextSwitch, Finder, QuickAdd, Schedule, SetupCard, StreamColumn, StreamPill, Streams.
- **IconButton** `app/atoms/IconButton.tsx`: a round button with only an icon on it, where words wouldn't fit. With an `href` it's a link. Uses links, Icon. Used by TaskRow, TimerTile, AppBar, QuickAdd, Schedule, StreamColumn, StreamPill, TimerControls.
- **SectionTitle** `app/atoms/SectionTitle.tsx`: the small coloured heading over a list or a part of a page. Used by Schedule, TaskSection.
- **Segments** `app/atoms/Segments.tsx`: choosing one of a few short things that sit side by side, such as Home, Work or Both. Uses Icon. Used by ContextSwitch, Finder, QuickAdd.
- **Tag** `app/atoms/Tag.tsx`: a small outlined label, such as an all-day event or a stream. Uses links, Dot. Used by QuickAdd, Schedule.
- **Tick** `app/atoms/Tick.tsx`: the round box that finishes a task, or brings back a finished one. Uses Icon. Used by TaskRow.

## The app: molecules

- **PageLink** `app/molecules/PageLink.tsx`: one page in the side bar or the bottom bar: its icon over its name. Uses Icon. Used by Navigation.
- **ScheduleRow** `app/molecules/ScheduleRow.tsx`: one line of a day's schedule: when, what, and a button to join or start it. Uses Icon. Used by Schedule.
- **TaskRow** `app/molecules/TaskRow.tsx`: one task in a list: its tick, title, facts and buttons. Uses Dot, Icon, IconButton, Tick, facts, tasks. Used by TaskList.
- **TimerTile** `app/molecules/TimerTile.tsx`: the running timer in the top bar: what it's for, how long is left, and its buttons. Uses Button, IconButton. Used by TimerControls.
- **Toast** `app/molecules/Toast.tsx`: the short message at the bottom of the screen, with at most one button. Uses Button.
- **WaterMeter** `app/molecules/WaterMeter.tsx`: how much water you've had today, against the day's goal, with a button to add some. Uses Button, Icon, water. Used by Today.

## The app: organisms

- **AppBar** `app/organisms/AppBar.tsx`: the bar along the top: the page's name, Home or Work, the timer, undo, and light or dark. Uses IconButton, names, screen, store, theme, ticks, undo, ContextSwitch, TimerControls. Used by App.
- **ContextSwitch** `app/organisms/ContextSwitch.tsx`: choosing Home, Work or Both, and saying whether you or Stimworld chose it. Uses Button, Icon, Segments, api, names, screen, store. Used by AppBar.
- **Finder** `app/organisms/Finder.tsx`: searching the tasks on this page, showing only some of them, and choosing their order. Uses Button, Chip, Icon, Segments, names, quick, saved, store. Used by Toolbar.
- **Navigation** `app/organisms/Navigation.tsx`: moving between pages: a side bar, or on a phone a bar along the bottom and a floating +. Uses AddButton, PageLink, quick, store. Used by App.
- **QuickAdd** `app/organisms/QuickAdd.tsx`: typing a new task, with a preview of the stream, day and importance it understood. Uses Icon, IconButton, Segments, Tag, api, dates, names, quick, saved, store. Used by Toolbar.
- **Schedule** `app/organisms/Schedule.tsx`: a day's events and the tasks with a time, in order, with a line at now. Uses Button, Hint, Icon, IconButton, SectionTitle, Tag, ScheduleRow, agenda, dates, names, plan, store, ticks, timer. Used by Today.
- **SetupCard** `app/organisms/SetupCard.tsx`: the short list on Today of what's worth setting up first. Uses Button, Icon, api, store, timer. Used by Today.
- **StreamColumn** `app/organisms/StreamColumn.tsx`: one stream on the Streams page: its tasks, and a place to drop others. Uses Button, Dot, Hint, Icon, IconButton, names, quick, screen, store, types, TaskList. Used by Streams.
- **StreamPill** `app/organisms/StreamPill.tsx`: a stream with nothing open, on one line: still a place to drop a task or add one. Uses Dot, Icon, IconButton, quick, types, TaskList. Used by Streams.
- **TaskList** `app/organisms/TaskList.tsx`: a list of tasks that can be opened, finished, timed, dragged and swiped. Uses TaskRow, api, facts, filters, links, store, tasks, timer, types. Used by StreamColumn, StreamPill, TaskSection, Today, Wall.
- **TaskSection** `app/organisms/TaskSection.tsx`: a titled list of tasks on a page, such as Focus or Coming up this week. Uses Button, Hint, SectionTitle, store, types, TaskList. Used by Streams, Today.
- **TimerControls** `app/organisms/TimerControls.tsx`: starting the timer from the top bar, and running it from there. Uses Button, IconButton, TimerTile, api, dates, store, ticks, timer. Used by AppBar.
- **Toolbar** `app/organisms/Toolbar.tsx`: what sits above a page of tasks: adding one, and finding them. Uses quick, store, Finder, QuickAdd. Used by App.

## The app: pages

- **App** `app/pages/App.tsx`: the whole window: the bars around every page, and the page itself. Uses AppBar, Navigation, Toolbar, store, timer, CurrentPage.
- **CurrentPage** `app/pages/CurrentPage.tsx`: showing the page the address asks for. Uses store, types, Streams, Today, Wall. Used by App.
- **Streams** `app/pages/Streams.tsx`: every stream side by side, with its tasks. Uses Icon, StreamColumn, StreamPill, TaskSection, filters, names, store. Used by CurrentPage.
- **Today** `app/pages/Today.tsx`: the day: focus tasks, the schedule, what's planned, what's done and what's coming. Uses Button, WaterMeter, Schedule, SetupCard, TaskList, TaskSection, agenda, dates, filters, names, store, ticks, types, water. Used by CurrentPage.
- **Wall** `app/pages/Wall.tsx`: today's tasks and the timer in big letters, for a screen on the wall. Uses Button, Hint, TaskList, api, dates, filters, names, store, ticks, timer. Used by CurrentPage.
