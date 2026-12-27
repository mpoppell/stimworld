# Calendar Month (view tabs, release 3) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A Month sub-view in the Calendar: a grid of weeks with each day's task names, to open and drag, with every item of the design's "Release 3".

**Architecture:** `state/month.ts` works out the grid, the tasks on each day, a day's load and meetings. The page `Month` draws a head, the grid of `MonthDay` cells and the `Unplanned` panel. Cells reuse `TaskList` (new look `"month"`) so opening and dragging onto `day:<date>` zones work as on Week. The address is `#/v/calendar/month/2026-12`; the colour choice is saved with the view.

**Tech Stack:** React 19.3, TypeScript, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-26-view-tabs-design.md`, "Release 3: Month".

## Global Constraints

- Weeks start on Monday. Week numbers are ISO weeks.
- The weekends toggle is Week's (Work days / All week, kept per Home / Work).
- Dragging changes the planned day only, never the due date, and never goes to Asana.
- Load: the total estimate; amber past the day's working hours, red past 1.5 times; no colour on a day with no working hours.
- Wording: **Today**, **Previous month**, **Next month**, **Unplanned**, "+3 more", "4 meetings", **Colour by**, **Stream**, **Home/Work**.
- Every part works at 390 px.

## Review Focus

- A month starting on a Sunday, or a February of four weeks: the grid has whole weeks and no missing day.
- A task planned in a gone-by day sits on today (as Week), not on the gone-by day.
- A task with no estimate counts as Stimworld's guess in the load.
- A bad month in the address shows this month.
- Dropping on a greyed day from the next month plans it there.

---

### Task 1: The month's working-out (`state/month.ts`)

**Produces:** `monthGrid(month: string, allWeek: boolean): { week: number; days: { day: string; inMonth: boolean }[] }[]`, `isoWeek(day): number`, `monthTasks(first, last): (day) => Item[]`, `dayLoad(day, tasks): { minutes: number; level: "" | "over" | "far" }`, `monthMeetings(day): { allDay: string[]; timed: number }`, `shownMonth()`, `goToMonth(month)`, `monthName(month)`. `sitsOn` exported from `state/week.ts`.

- [ ] Tests first in `state/month.test.ts`: February 2027 (starts Monday) is 4 weeks; March 2026 (starts Sunday) has 6 weeks with 2026-02-23 first, greyed; work days only drops Saturday and Sunday; `isoWeek("2026-12-28") === 53`, `isoWeek("2027-01-04") === 1`; load of two 90-minute tasks on an 8-hour work day is `{180, ""}`, of 600 minutes `"over"`, of 800 `"far"`, and on a day off `""`. See them fail; write; pass.
- [ ] Commit "Month 1: working out the month".

### Task 2: The address and the colour choice

- [ ] Route test: `#/v/calendar/month/2027-02` gives `ui.view = "month"`, `ui.month = "2027-02"`; this month gives `null`; `#/v/calendar/month/2027-13` gives `null`. `tabAddress` writes `/month/<month>`. Tabs test: changing `ui.monthColour` on the calendar tab makes it dirty, and Save sends `colour`. Write, fail, pass.
- [ ] DaySwitch gets Month. Commit "Month 2: its address and colour".

### Task 3: The grid

**Files:** `TaskRow` look `"month"` (one line, no tick or buttons, edge coloured by `colour`), `TaskList` options `day` (flags tasks due that day) and `colourOf`; `AddOnDay` option `small` (an icon button) and `startOpen`; organism `MonthDay` (+ gallery); page `Month` (+ CSS); `CurrentPage`, `names`, `TAB_PAGES`, `ASSIGNED_PAGES`.

- [ ] Browser check first (`test_month.py`): see the planned task's name on its day; open it by clicking; drag it to another day and it's planned there with its due date unchanged; "+N more" opens; double-click a day to add; a greyed next-month day takes a drop; the week number shows; Colour by changes and dirties the tab; Unplanned panel search finds a task and dragging from it plans it; load shows "3h" and amber past working hours; phone 390 px. See it fail.
- [ ] Build it; checks pass; screenshots desktop and phone.
- [ ] Commit "Month 3: the grid".

### Task 4: Release 0.49.0

- [ ] Version, a succinct CHANGELOG; every check; PR; merge when green; install and read the log.
