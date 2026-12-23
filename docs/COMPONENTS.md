# Component map

Written by `npm run map` in `stimworld/web`. Don't edit it by hand. Paths start from `stimworld/web/src/`.

## The app: state

- **agenda** `app/state/agenda.ts`: a day's calendar events, with the tasks that have a time among them. Uses dates, estimates, filters, store, types. Used by facts, plan.
- **api** `app/state/api.ts`: asking the server for something (api), or changing something and showing the result (act). Uses store, toast. Used by live, tasks, timer.
- **dates** `app/state/dates.ts`: today, days and lengths of time, in words. Uses store. Used by agenda, estimates, facts, filters, plan, tasks, timer.
- **estimates** `app/state/estimates.ts`: times of day as minutes since midnight, and how long a task should take. Uses dates, types. Used by agenda, facts, plan.
- **facts** `app/state/facts.ts`: the short facts under a task's title: how pressing it is, its day, where, its stream and what it's connected to. Uses agenda, dates, estimates, filters, names, things, types.
- **filters** `app/state/filters.ts`: which tasks to show, in what order, and which marker gives a task its coloured edge. Uses dates, store, types. Used by agenda, facts, plan.
- **links** `app/state/links.ts`: deciding whether an address is safe to tap. Used by tasks.
- **live** `app/state/live.ts`: keeping the screen up to date while it's open, whichever device or app made the change. Uses api, store.
- **names** `app/state/names.ts`: the names of things you choose from: markers, filters, orders, importance, days and pages. Uses types. Used by facts.
- **plan** `app/state/plan.ts`: how full a day is: its working hours, meetings, tasks with a time, and what's still free. Uses agenda, dates, estimates, filters, store, types.
- **saved** `app/state/saved.ts`: small choices kept on this device, such as light or dark. Used by store, theme.
- **store** `app/state/store.ts`: the one copy of the data from the server (S) and of what's chosen on screen (ui), and telling the screen when they change. Uses saved, toast, types. Used by agenda, api, dates, filters, live, plan, tasks, theme, things, timer.
- **tasks** `app/state/tasks.ts`: what a task's own buttons do: finish it, bring it back, put it on today, or open where it came from. Uses api, dates, links, store, toast, types.
- **theme** `app/state/theme.ts`: light or dark: chosen here, or following Home Assistant, or else the device. Uses saved, store.
- **things** `app/state/things.ts`: finding the home's places and things by number, and saying where one is. Uses store, types. Used by facts.
- **timer** `app/state/timer.ts`: the pomodoro and plain timer: starting it, what it's for, and how long is left. Uses api, dates, store, types.
- **toast** `app/state/toast.ts`: the short message at the bottom of the screen, such as "Completed", with an Undo or another button. Used by api, store, tasks.
- **types** `app/state/types.ts`: the shape of everything the server sends, as in GET api/state. Used by agenda, estimates, facts, filters, names, plan, store, tasks, things, timer.

## The app: atoms

- **Button** `app/atoms/Button.tsx`: anything you press that has words on it. Uses Icon. Used by Toast.
- **Icon** `app/atoms/Icon.tsx`: one of Stimworld's icons, in the colour of the text around it. Used by Button, IconButton.
- **IconButton** `app/atoms/IconButton.tsx`: a round button with only an icon on it, where words wouldn't fit. Uses Icon.

## The app: molecules

- **Toast** `app/molecules/Toast.tsx`: the short message at the bottom of the screen, with at most one button. Uses Button.
