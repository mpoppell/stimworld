# Component map

Written by `npm run map` in `stimworld/web`. Don't edit it by hand. Paths start from `stimworld/web/src/`.

## The app: state

- **agenda** `app/state/agenda.ts`: a day's calendar events, with the tasks that have a time among them. Uses dates, estimates, filters, store, types. Used by DayEvents, DayColumn, Event, Meeting, Schedule, TaskConnections, Today, Week, dialogs, facts, plan.
- **answers** `app/state/answers.ts`: asking the server for something only one part of the screen needs, such as what a meeting is connected to. Uses api, toast. Used by Event, Meeting, Outline, TaskConnections.
- **api** `app/state/api.ts`: asking the server for something (api), or changing something and showing the result (act). Uses store, toast. Used by AddThing, ContextSwitch, Event, Meeting, Palette, Planner, QuickAdd, SetupCard, TaskConnections, TaskList, TaskSheet, ThingFields, ThingSheet, TimerControls, ToGet, When, Wall, answers, commands, connect, drag, drop, edits, files, live, planner, quick, task-links, tasks, thing-connect, timer, to-send, undo, water, week.
- **blueprint** `app/state/blueprint.ts`: how the Blueprint is being looked at: as a tree, a table or the floor map. Uses store. Used by App.
- **commands** `app/state/commands.ts`: what the search box over everything (Ctrl+K) can do besides finding a task. Uses api, dialogs, quick, store, theme, timer. Used by Palette.
- **connect** `app/state/connect.ts`: the ways tasks, things and meetings can be connected, finding something to connect to, and doing it. Uses api, types. Used by Connect, Ends, Event, Meeting, Outline, Pair, TaskConnections, ToGet, dialogs.
- **dates** `app/state/dates.ts`: today, days and lengths of time, in words. Uses store. Used by DayEvents, PlanCard, AddOnDay, AsanaTaskRow, DayColumn, DayTimeline, Planner, QuickAdd, Schedule, TaskConnections, TaskMore, TaskSheet, TimerControls, When, Today, Wall, Week, WeekDay, agenda, dialogs, drop, estimates, facts, filters, plan, planner, quick, route, task-links, task-story, tasks, timer, undo, week.
- **dialogs** `app/state/dialogs.ts`: opening and closing the window over the page. Only one is open at a time, so opening another replaces it. Uses agenda, connect, dates, store, sheet, types. Used by AddThing, AppBar, Connect, Dialogs, Ends, Event, Meeting, Navigation, Outline, Pair, Palette, Planner, Schedule, TaskConnections, TaskSheet, ThingConnect, ThingConnections, ThingSheet, When, commands, drag, row-swipe.
- **drag** `app/state/drag.ts`: picking a task up with a mouse, a pen or a finger, and putting it down in another place or list. Uses dialogs, api, drop, store, toast, types. Used by TaskList, row-swipe.
- **drop** `app/state/drop.ts`: what dropping a task on a list does to it. The list's data-zone picks the entry in ZONES. Uses api, dates, filters, store, toast, types. Used by drag.
- **edits** `app/state/edits.ts`: saving a task's own fields as they're edited: typing after a pause, everything else straight away. Uses api, store, toast, types. Used by StreamPicker, TaskMore, TaskSheet, sheet, to-send.
- **estimates** `app/state/estimates.ts`: times of day as minutes since midnight, and how long a task should take. Uses dates, types. Used by PlanCard, DayColumn, DayTimeline, Planner, agenda, facts, plan, planner.
- **facts** `app/state/facts.ts`: the short facts under a task's title: how pressing it is, its day, where, its stream and what it's connected to. Uses agenda, dates, estimates, filters, names, things, types. Used by TaskRow, TaskList.
- **files** `app/state/files.ts`: photos, receipts and manuals on a task, place or thing. They're kept in Airtable, with a small picture here. Uses api, things, toast. Used by Files, TaskSheet.
- **filters** `app/state/filters.ts`: which tasks to show, in what order, and which marker gives a task its coloured edge. Uses dates, store, types. Used by Palette, StreamPicker, TaskList, Streams, Today, Wall, agenda, drop, facts, plan, planner, week.
- **floor-map** `app/state/floor-map.ts`: the rooms on the Floor Map app's map, and which one a place or thing is in. Uses things. Used by FloorMap, thing-fields.
- **links** `app/state/links.ts`: deciding whether an address is safe to tap. Used by Button, IconButton, Tag, DayEvents, FileTile, Schedule, TaskList, TaskSheet, tasks.
- **live** `app/state/live.ts`: keeping the screen up to date while it's open, whichever device or app made the change. Uses api, store, timer.
- **names** `app/state/names.ts`: the names of things you choose from: markers, filters, orders, importance, days and pages. Uses types. Used by DayEvents, AppBar, ContextSwitch, Finder, QuickAdd, Schedule, StreamColumn, StreamPicker, TaskSheet, Streams, Today, Wall, Week, facts, route.
- **plan** `app/state/plan.ts`: how full a day is: its working hours, meetings, tasks with a time, and what's still free. Uses agenda, dates, estimates, filters, store, types. Used by DayColumn, DayTimeline, Planner, Schedule, Week, planner, week.
- **planner** `app/state/planner.ts`: giving a day's tasks a time: which to offer, filling the gaps between meetings, and saving it. Uses api, dates, estimates, filters, plan, store, types. Used by Planner.
- **quick** `app/state/quick.ts`: the "Add a task" box: what's typed in it, whether a phone shows it, and adding the task. Uses api, dates, store, toast, types. Used by Finder, Navigation, Palette, QuickAdd, StreamColumn, StreamPill, Toolbar, commands, week.
- **route** `app/state/route.ts`: turning the address, such as #/week/2026-12-24, into the page to show. Uses dates, names, store.
- **row-swipe** `app/state/row-swipe.ts`: a finger on a task: swipe right to finish it (or bring it back), left to plan it, or hold still to pick it up. Uses dialogs, drag, tasks, types. Used by TaskList.
- **saved** `app/state/saved.ts`: small choices kept on this device, such as light or dark. Used by Finder, QuickAdd, store, theme, thing-fields, week.
- **screen** `app/state/screen.ts`: knowing whether this is a phone, for the few places that work differently there, and noticing a click elsewhere. Used by SideSheet, AppBar, ContextSwitch, DayTimeline, StreamColumn, StreamPicker, TaskSheet, ThingSheet, Week.
- **sheet** `app/state/sheet.ts`: opening and closing the sheet at the side, which shows one task, or one place or thing. Uses edits, store, to-send. Used by AddThing, FloorMap, Palette, Schedule, TaskConnections, TaskList, TaskSheet, ThingConnections, ThingSheet, dialogs.
- **store** `app/state/store.ts`: the one copy of the data from the server (S) and of what's chosen on screen (ui), and telling the screen when they change. Uses saved, toast, types. Used by AddThing, AppBar, AsanaNote, ContextSwitch, DayColumn, Dialogs, Event, Files, Finder, FloorMap, Navigation, Palette, Planner, QuickAdd, Schedule, SetupCard, Sheets, StreamColumn, StreamPicker, TaskConnections, TaskList, TaskMore, TaskSection, TaskSheet, ThingConnect, ThingConnections, ThingFields, ThingSheet, TimerControls, Toolbar, When, App, CurrentPage, Streams, Today, Wall, Week, WeekDay, agenda, api, blueprint, commands, dates, dialogs, drag, drop, edits, filters, live, plan, planner, quick, route, sheet, task-story, tasks, theme, thing-connect, thing-fields, things, timer, to-send, undo, week.
- **swipe** `app/state/swipe.ts`: telling a sideways swipe across something, such as a day, from a tap or a scroll. Used by DayColumn.
- **task-links** `app/state/task-links.ts`: a task's connections to other tasks, in the groups its sheet shows, with other people's Asana tasks among them. Uses api, dates, types. Used by AsanaTaskRow, TaskConnections.
- **task-story** `app/state/task-story.ts`: the sentences under More details: where a task came from, its time, and when it was added and finished. Uses dates, store, types. Used by TaskMore.
- **task-streams** `app/state/task-streams.ts`: what pressing a stream does to the ones a task is in. One of them is its main stream. Used by StreamPicker.
- **tasks** `app/state/tasks.ts`: what a task's own buttons do: finish it, bring it back, put it on today, or open where it came from. Uses api, dates, links, store, toast, types. Used by TaskRow, TaskConnections, TaskList, TaskSheet, ToGet, row-swipe.
- **theme** `app/state/theme.ts`: light or dark: chosen here, or following Home Assistant, or else the device. Uses saved, store. Used by AppBar, commands.
- **thing-connect** `app/state/thing-connect.ts`: the ways to connect a place or thing to a task or another thing, what can be picked for each, and doing it. Uses api, store, things, toast, types. Used by ThingConnect, ThingConnections, ThingSheet.
- **thing-fields** `app/state/thing-fields.ts`: the details a place or thing can have, which ones suit each kind, and the ones pinned or hidden on this device. Uses floor-map, saved, store, things, types. Used by AddThing, ThingFields.
- **things** `app/state/things.ts`: finding the home's places and things by number, and saying where one is. Uses store, types. Used by AddThing, FloorMap, Sheets, TaskConnections, ThingConnections, ThingFields, ThingSheet, facts, files, floor-map, thing-connect, thing-fields.
- **ticks** `app/state/ticks.ts`: drawing a component again every so often, for clocks and "in 5 min". Used by AppBar, Schedule, TimerControls, Today, Wall.
- **timer** `app/state/timer.ts`: the pomodoro and plain timer: starting it, what it's for, and how long is left. Uses api, dates, store, types. Used by Schedule, SetupCard, TaskList, TaskSheet, TimerControls, App, Wall, commands, live.
- **to-send** `app/state/to-send.ts`: edits to a task's fields that belong to another app, such as Asana's notes, which wait until you press Sync. Uses api, edits, store, toast, types. Used by AsanaNote, TaskSheet, sheet.
- **toast** `app/state/toast.ts`: the short message at the bottom of the screen, such as "Completed", with an Undo or another button. Used by FloorMap, answers, api, drag, drop, edits, files, quick, store, tasks, thing-connect, to-send, water, week.
- **types** `app/state/types.ts`: the shape of everything the server sends, as in GET api/state. Used by SyncsLine, AddThing, AnyDay, AsanaNote, DayColumn, DayTimeline, Meeting, Planner, StreamColumn, StreamPicker, StreamPill, TaskConnections, TaskList, TaskMore, TaskSection, TaskSheet, ThingConnections, ThingFields, ThingSheet, ToGet, Unplanned, CurrentPage, Today, agenda, connect, dialogs, drag, drop, edits, estimates, facts, filters, names, plan, planner, quick, row-swipe, store, task-links, task-story, tasks, thing-connect, thing-fields, things, timer, to-send, week.
- **undo** `app/state/undo.ts`: taking back the last change, for as long as the server still can. Uses api, dates, store. Used by AppBar.
- **water** `app/state/water.ts`: today's water from the Wellbeing Tracker, and adding a glass. Uses api, toast. Used by WaterMeter, Today.
- **week** `app/state/week.ts`: which week and day the Week page shows, and which tasks sit where in it. Uses api, dates, filters, plan, quick, saved, store, toast, types. Used by AddOnDay, DayColumn, Week, WeekDay.

## The app: atoms

- **AddButton** `app/atoms/AddButton.tsx`: the big square + that starts a new task. Uses Icon. Used by Navigation.
- **Button** `app/atoms/Button.tsx`: anything you press that has words on it. With an `href` it's a link that looks like one. Uses links, Icon. Used by TimerTile, Toast, WaterMeter, AddOnDay, AddThing, AsanaNote, ContextSwitch, Event, Files, Finder, Meeting, Outline, Planner, Schedule, SetupCard, StreamColumn, StreamPicker, TaskConnections, TaskSection, TaskSheet, ThingConnections, ThingSheet, TimerControls, ToGet, Today, Wall, Week, WeekDay.
- **Checkbox** `app/atoms/Checkbox.tsx`: a square box to tick, such as a thing you've got, or a choice in a list. Used by ToGet.
- **Chip** `app/atoms/Chip.tsx`: a small button to choose or take away one of several things, such as a filter or a stream. Uses Dot, Icon. Used by Connect, Finder, StreamPicker, TaskSheet, ThingConnect, ThingFields.
- **Dot** `app/atoms/Dot.tsx`: the round spot of colour that stands for a stream, or for Home or Work. Used by Chip, Tag, DayEvents, TaskRow, StreamColumn, StreamPill.
- **Field** `app/atoms/Field.tsx`: the outlined frame around something to type in or choose from, with its name on the edge. Used by SelectField, TextField.
- **Help** `app/atoms/Help.tsx`: a quiet line that explains what's beside or under it. Used by AsanaNote, AsanaTaskRow, Connect, Event, Files, FloorMap, Meeting, Outline, Planner, TaskConnections, TaskSheet, ThingConnect, ThingConnections, ThingFields, ThingSheet.
- **Hint** `app/atoms/Hint.tsx`: what to say where a list is empty. Used by AnyDay, Ends, Event, Outline, Planner, Schedule, StreamColumn, TaskSection, Wall.
- **Icon** `app/atoms/Icon.tsx`: one of Stimworld's icons, in the colour of the text around it. Used by AddButton, Button, Chip, IconButton, Segments, SelectField, SyncLabel, Tick, ConnectionRow, FileTile, Fold, OutlineRow, PageLink, PickList, ScheduleRow, TaskRow, WaterMeter, ContextSwitch, DayColumn, Finder, Palette, QuickAdd, Schedule, SetupCard, StreamColumn, StreamPicker, StreamPill, ThingFields, Streams.
- **IconButton** `app/atoms/IconButton.tsx`: a round button with only an icon on it, where words wouldn't fit. With an `href` it's a link. Uses links, Icon. Used by ConnectionRow, Dialog, FileTile, OutlineRow, SideSheet, TaskRow, TimerTile, AppBar, AsanaTaskRow, DayTimeline, QuickAdd, Schedule, StreamColumn, StreamPill, TaskSheet, ThingFields, ThingSheet, TimerControls, Week, WeekDay.
- **InlineButton** `app/atoms/InlineButton.tsx`: something to press inside a sentence, that looks like a link. Used by Week.
- **Label** `app/atoms/Label.tsx`: the quiet heading over a group in a window or a side sheet. Used by ConnectionGroup, AsanaNote, AsanaTaskRow, Event, Meeting, Outline, Planner, StreamPicker, TaskConnections, TaskSheet, ThingConnections, ThingSheet.
- **SectionTitle** `app/atoms/SectionTitle.tsx`: the small coloured heading over a list or a part of a page. Used by Schedule, TaskSection.
- **Segments** `app/atoms/Segments.tsx`: choosing one of a few short things that sit side by side, such as Home, Work or Both. Uses Icon. Used by ContextSwitch, Finder, QuickAdd, TaskSheet, Week.
- **SelectField** `app/atoms/SelectField.tsx`: choosing one of a few things from a list that drops down. Uses Field, Icon. Used by AddThing, ThingFields, ThingSheet.
- **SyncLabel** `app/atoms/SyncLabel.tsx`: a field's name when what's in it also goes to another app: by itself, or when you press Sync. Uses Icon. Used by AsanaNote, TaskSheet.
- **Tag** `app/atoms/Tag.tsx`: a small outlined label, such as an all-day event or a stream. Uses links, Dot. Used by DayColumn, QuickAdd, Schedule, StreamPicker, Week, WeekDay.
- **TextField** `app/atoms/TextField.tsx`: typing something: a line, a number, a date, or with `rows` a longer note. Uses Field. Used by AddField, AddThing, AsanaNote, Connect, TaskMore, TaskSheet, ThingConnect, ThingFields, ThingSheet, When.
- **Tick** `app/atoms/Tick.tsx`: the round box that finishes a task, or brings back a finished one. Uses Icon. Used by TaskRow, TaskConnections.

## The app: molecules

- **AddField** `app/molecules/AddField.tsx`: typing something and pressing Enter to add it to the list above. Uses TextField. Used by TaskConnections, ThingSheet.
- **ConnectionGroup** `app/molecules/ConnectionGroup.tsx`: one kind of connection under its name, such as "Subtasks", with a ConnectionRow for each. Uses Label. Used by TaskConnections, ThingConnections, ToGet.
- **ConnectionRow** `app/molecules/ConnectionRow.tsx`: something connected to what's open: press its name to open it, or the cross to disconnect it. Uses Icon, IconButton. Used by AsanaTaskRow, Ends, TaskConnections, ThingConnections, ToGet.
- **DayEvents** `app/molecules/DayEvents.tsx`: a short look at a day's calendar in its column on Week: how much is meetings, then the first few events. Uses Dot, agenda, dates, links, names. Used by DayColumn.
- **DayPill** `app/molecules/DayPill.tsx`: one day in the strip of days on a phone. Tap it to see that day, or drop a task on it. Used by Week.
- **Dialog** `app/molecules/Dialog.tsx`: a window over the page with a title, for one short job. Uses IconButton. Used by AddThing, Connect, Event, Meeting, Outline, Pair, Planner, ThingConnect, When.
- **FileTile** `app/molecules/FileTile.tsx`: one photo, receipt or manual as a small picture that opens the real file. Uses Icon, IconButton, links. Used by Files.
- **Fold** `app/molecules/Fold.tsx`: details that stay folded away under their title until someone opens them. Uses Icon. Used by TaskMore, ThingFields.
- **OutlineRow** `app/molecules/OutlineRow.tsx`: a line in an outline: its name opens it, and the arrow shows what's connected to it underneath. Uses Icon, IconButton. Used by Outline.
- **PageHead** `app/molecules/PageHead.tsx`: the top of a page about a stretch of time: its name, and the buttons that move to another. Used by Week, WeekDay.
- **PageLink** `app/molecules/PageLink.tsx`: one page in the side bar or the bottom bar: its icon over its name. Uses Icon. Used by Navigation.
- **PickList** `app/molecules/PickList.tsx`: a list of things to press, one of which gets picked: what a search found, or a few choices. Uses Icon. Used by Connect, Meeting, Pair, ThingConnect, When.
- **PlanCard** `app/molecules/PlanCard.tsx`: a task waiting for a time, in the list beside the planner's day, with how long it should take. Uses dates, estimates. Used by Planner.
- **ScheduleRow** `app/molecules/ScheduleRow.tsx`: one line of a day's schedule: when, what, and a button to join or start it. Uses Icon. Used by Schedule.
- **SideSheet** `app/molecules/SideSheet.tsx`: the panel that opens at the right for one task or thing. On a phone it rises from the bottom instead. Uses IconButton, screen. Used by TaskSheet, ThingSheet.
- **SyncsLine** `app/molecules/SyncsLine.tsx`: the line under a task's title that says which other apps it goes to or came from. Uses types. Used by TaskSheet.
- **TaskRow** `app/molecules/TaskRow.tsx`: one task in a list: its tick, title, facts and buttons. Uses Dot, Icon, IconButton, Tick, facts, tasks. Used by TaskList.
- **TimerTile** `app/molecules/TimerTile.tsx`: the running timer in the top bar: what it's for, how long is left, and its buttons. Uses Button, IconButton. Used by TimerControls.
- **Toast** `app/molecules/Toast.tsx`: the short message at the bottom of the screen, with at most one button. Uses Button.
- **WaterMeter** `app/molecules/WaterMeter.tsx`: how much water you've had today, against the day's goal, with a button to add some. Uses Button, Icon, water. Used by Today.

## The app: organisms

- **AddOnDay** `app/organisms/AddOnDay.tsx`: adding tasks straight onto a day: a button that turns into a box, which stays for the next one. Uses Button, dates, week. Used by DayColumn, WeekDay.
- **AddThing** `app/organisms/AddThing.tsx`: adding a place or thing, with whatever details are known about it. Uses Button, SelectField, TextField, Dialog, api, dialogs, sheet, store, thing-fields, things, types, ThingFields. Used by Dialogs.
- **AnyDay** `app/organisms/AnyDay.tsx`: the week's tasks that aren't for a set day. Tasks can be dropped here. Uses Hint, types, TaskList. Used by Week, WeekDay.
- **AppBar** `app/organisms/AppBar.tsx`: the bar along the top: the page's name, Home or Work, the timer, undo, and light or dark. Uses IconButton, dialogs, names, screen, store, theme, ticks, undo, ContextSwitch, TimerControls. Used by App.
- **AsanaNote** `app/organisms/AsanaNote.tsx`: one of a task's notes in Asana: reading it, and editing it here. Uses Button, Help, Label, SyncLabel, TextField, store, to-send, types. Used by TaskSheet.
- **AsanaTaskRow** `app/organisms/AsanaTaskRow.tsx`: someone else's Asana task that this one waits for: a line, which opens to show its notes. Uses Help, IconButton, Label, ConnectionRow, dates, task-links. Used by TaskConnections.
- **Connect** `app/organisms/Connect.tsx`: connecting a task, thing or meeting to another: choose how, then find it or make it. Uses Chip, Help, TextField, Dialog, PickList, connect, dialogs. Used by Dialogs.
- **ContextSwitch** `app/organisms/ContextSwitch.tsx`: choosing Home, Work or Both, and saying whether you or Stimworld chose it. Uses Button, Icon, Segments, api, names, screen, store. Used by AppBar.
- **DayColumn** `app/organisms/DayColumn.tsx`: one day on the Week page: its events, its tasks, a place to drop others and a way to add one. Uses Icon, Tag, DayEvents, agenda, dates, estimates, plan, store, swipe, types, week, AddOnDay, TaskList. Used by Week.
- **DayTimeline** `app/organisms/DayTimeline.tsx`: a day drawn to scale in the planner: meetings on the left, tasks with a time on the right, and the free gaps. Uses IconButton, dates, estimates, plan, screen, types. Used by Planner.
- **Dialogs** `app/organisms/Dialogs.tsx`: drawing whichever window is open over the page. Uses dialogs, store, AddThing, Connect, Event, Meeting, Outline, Pair, Palette, Planner, ThingConnect, When. Used by App.
- **Ends** `app/organisms/Ends.tsx`: a list of what a meeting is connected to. Each opens, and each can be disconnected. Uses Hint, ConnectionRow, connect, dialogs. Used by Event, Meeting.
- **Event** `app/organisms/Event.tsx`: a calendar event: what this one is connected to, what every one of it is, and connecting either. Uses Button, Help, Hint, Label, Dialog, agenda, answers, api, connect, dialogs, store, Ends. Used by Dialogs.
- **Files** `app/organisms/Files.tsx`: the photos, receipts and manuals of a task, place or thing, and adding one. Uses Button, Help, FileTile, files, store. Used by TaskSheet, ThingSheet.
- **Finder** `app/organisms/Finder.tsx`: searching the tasks on this page, showing only some of them, and choosing their order. Uses Button, Chip, Icon, Segments, names, quick, saved, store. Used by Toolbar.
- **FloorMap** `app/organisms/FloorMap.tsx`: the Floor Map app's page inside the Blueprint, linked to places by room. Uses Help, floor-map, sheet, store, things, toast. Used by App.
- **Meeting** `app/organisms/Meeting.tsx`: a meeting that something is connected to, whether or not it's in the calendar yet. Uses Button, Help, Label, Dialog, PickList, types, agenda, answers, api, connect, dialogs, Ends. Used by Dialogs.
- **Navigation** `app/organisms/Navigation.tsx`: moving between pages: a side bar, or on a phone a bar along the bottom and a floating +. Uses dialogs, AddButton, PageLink, quick, store. Used by App.
- **Outline** `app/organisms/Outline.tsx`: everything connected to a task, thing or meeting, and what's connected to that, a level at a time. Uses Button, Help, Hint, Label, Dialog, OutlineRow, answers, connect, dialogs. Used by Dialogs.
- **Pair** `app/organisms/Pair.tsx`: saying how two tasks are connected, after one is held over the other. Uses Dialog, PickList, connect, dialogs. Used by Dialogs.
- **Palette** `app/organisms/Palette.tsx`: one box for everything (Ctrl+K): find a task, go somewhere, do something, or add what you typed. Uses sheet, Icon, api, commands, dialogs, filters, quick, store. Used by Dialogs.
- **Planner** `app/organisms/Planner.tsx`: planning a day: tasks dragged, or tapped and then given a time, into the free gaps between meetings. Uses Button, Help, Hint, Label, Dialog, PlanCard, api, dates, dialogs, estimates, plan, planner, store, types, DayTimeline. Used by Dialogs.
- **QuickAdd** `app/organisms/QuickAdd.tsx`: typing a new task, with a preview of the stream, day and importance it understood. Uses Icon, IconButton, Segments, Tag, api, dates, names, quick, saved, store. Used by Toolbar.
- **Schedule** `app/organisms/Schedule.tsx`: a day's events and the tasks with a time, in order, with a line at now. Uses sheet, Button, Hint, Icon, IconButton, SectionTitle, Tag, ScheduleRow, agenda, dates, dialogs, links, names, plan, store, ticks, timer. Used by Today, WeekDay.
- **SetupCard** `app/organisms/SetupCard.tsx`: the short list on Today of what's worth setting up first. Uses Button, Icon, api, store, timer. Used by Today.
- **Sheets** `app/organisms/Sheets.tsx`: drawing the open task, or place or thing, at the side of the page. Uses store, things, TaskSheet, ThingSheet. Used by App.
- **StreamColumn** `app/organisms/StreamColumn.tsx`: one stream on the Streams page: its tasks, and a place to drop others. Uses Button, Dot, Hint, Icon, IconButton, names, quick, screen, store, types, TaskList. Used by Streams.
- **StreamPicker** `app/organisms/StreamPicker.tsx`: which streams a task is in, and which is its main one. Uses Button, Chip, Icon, Label, Tag, edits, filters, names, screen, store, task-streams, types. Used by TaskSheet.
- **StreamPill** `app/organisms/StreamPill.tsx`: a stream with nothing open, on one line: still a place to drop a task or add one. Uses Dot, Icon, IconButton, quick, types, TaskList. Used by Streams.
- **TaskConnections** `app/organisms/TaskConnections.tsx`: everything a task is connected to, in groups, with ways to add and remove each. Uses Button, Help, Label, Tick, AddField, ConnectionGroup, ConnectionRow, agenda, answers, api, connect, dates, dialogs, sheet, store, task-links, tasks, things, types, AsanaTaskRow, ToGet. Used by TaskSheet.
- **TaskList** `app/organisms/TaskList.tsx`: a list of tasks that can be opened, finished, timed, dragged and swiped. Uses sheet, TaskRow, api, drag, facts, filters, links, row-swipe, store, tasks, timer, types. Used by AnyDay, DayColumn, StreamColumn, StreamPill, TaskSection, ThingSheet, Today, Wall.
- **TaskMore** `app/organisms/TaskMore.tsx`: the folded end of a task's sheet: its reminder, link, what Asana says, and where it came from. Uses TextField, Fold, dates, edits, store, task-story, types. Used by TaskSheet.
- **TaskSection** `app/organisms/TaskSection.tsx`: a titled list of tasks on a page, such as Focus or Coming up this week. Uses Button, Hint, SectionTitle, store, types, TaskList. Used by Unplanned, Streams, Today, WeekDay.
- **TaskSheet** `app/organisms/TaskSheet.tsx`: the open task: everything about it, and changing it. Uses Button, Chip, Help, IconButton, Label, Segments, SyncLabel, TextField, SideSheet, SyncsLine, api, dates, dialogs, edits, files, links, names, screen, sheet, store, tasks, timer, to-send, types, AsanaNote, Files, StreamPicker, TaskConnections, TaskMore. Used by Sheets.
- **ThingConnect** `app/organisms/ThingConnect.tsx`: connecting a place or thing to a task, or to another place or thing: choose how, then find it or add it. Uses Chip, Help, TextField, Dialog, PickList, dialogs, store, thing-connect. Used by Dialogs.
- **ThingConnections** `app/organisms/ThingConnections.tsx`: where a place or thing is, what it holds, and what it's tied to. Uses Button, Help, Label, ConnectionGroup, ConnectionRow, dialogs, sheet, store, thing-connect, things, types. Used by ThingSheet.
- **ThingFields** `app/organisms/ThingFields.tsx`: the details of a place or thing, each saved as you leave it, with ways to pin and hide them on this device. Uses Chip, Help, Icon, IconButton, SelectField, TextField, Fold, api, store, thing-fields, things, types. Used by AddThing, ThingSheet.
- **ThingSheet** `app/organisms/ThingSheet.tsx`: an open place or thing: its tasks, connections, files and details, and changing them. Uses Button, Help, IconButton, Label, SelectField, TextField, AddField, SideSheet, api, dialogs, screen, sheet, store, thing-connect, things, types, Files, TaskList, ThingConnections, ThingFields. Used by Sheets.
- **TimerControls** `app/organisms/TimerControls.tsx`: starting the timer from the top bar, and running it from there. Uses Button, IconButton, TimerTile, api, dates, store, ticks, timer. Used by AppBar.
- **ToGet** `app/organisms/ToGet.tsx`: a task's list of things to get, ticked off one by one, such as on a trip to the shops. Uses Button, Checkbox, ConnectionGroup, ConnectionRow, api, connect, tasks, types. Used by TaskConnections.
- **Toolbar** `app/organisms/Toolbar.tsx`: what sits above a page of tasks: adding one, and finding them. Uses quick, store, Finder, QuickAdd. Used by App.
- **Unplanned** `app/organisms/Unplanned.tsx`: the open tasks with no day and no week, under the Week page. Dropping one here takes it off the plan. Uses types, TaskSection. Used by Week, WeekDay.
- **When** `app/organisms/When.tsx`: planning a task in a tap: a day, next week, a date, or a time today. Uses TextField, Dialog, PickList, api, dates, dialogs, store. Used by Dialogs.

## The app: pages

- **App** `app/pages/App.tsx`: the whole window: the bars around every page, and the page itself. Uses AppBar, Dialogs, FloorMap, Navigation, Sheets, Toolbar, blueprint, store, timer, CurrentPage.
- **CurrentPage** `app/pages/CurrentPage.tsx`: showing the page the address asks for. Uses store, types, Streams, Today, Wall, Week. Used by App.
- **Streams** `app/pages/Streams.tsx`: every stream side by side, with its tasks. Uses Icon, StreamColumn, StreamPill, TaskSection, filters, names, store. Used by CurrentPage.
- **Today** `app/pages/Today.tsx`: the day: focus tasks, the schedule, what's planned, what's done and what's coming. Uses Button, WaterMeter, Schedule, SetupCard, TaskList, TaskSection, agenda, dates, filters, names, store, ticks, types, water. Used by CurrentPage.
- **Wall** `app/pages/Wall.tsx`: today's tasks and the timer in big letters, for a screen on the wall. Uses Button, Hint, TaskList, api, dates, filters, names, store, ticks, timer. Used by CurrentPage.
- **Week** `app/pages/Week.tsx`: planning a week: its days side by side, with their events and tasks. Tasks are dragged between days to plan them. Uses Button, IconButton, InlineButton, Segments, Tag, DayPill, PageHead, AnyDay, DayColumn, Unplanned, agenda, dates, names, plan, screen, store, week, WeekDay. Used by CurrentPage.
- **WeekDay** `app/pages/WeekDay.tsx`: one day: its whole schedule beside its tasks, with the week's other tasks to drag in. Uses Button, IconButton, Tag, PageHead, AddOnDay, AnyDay, Schedule, TaskSection, Unplanned, dates, store, week. Used by Week.
