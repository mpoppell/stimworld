# Calendar Day and Week (view tabs, release 2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** One Day page for any day (today's extras on today), with ← / Today / → on Day and Week, and Week only ever the week.

**Architecture:** The Calendar's Day keeps the page name `today`, now with `ui.day` (null means today). A new page `Day` draws one head and then today's sections (from `Today`) or another day's (from `WeekDay`). `Week` no longer draws single days.

**Tech Stack:** React 19.3, TypeScript, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-26-view-tabs-design.md`, "Release 2".

## Global Constraints

- Wording is one or two words: **Today**, **Previous day**, **Next day**, **Previous week**, **Next week**.
- Nothing from Today is lost: focus, next up, water meter, meeting questions, schedule, carried over, done, coming up, unplanned.
- Week keeps Work days / All week, remembered for Home and Work.
- A Calendar view's filters apply to tasks, not events.
- Phone and desktop browser checks for every change.

## Review Focus

- `#/v/calendar/day/<today>` and `#/v/calendar/day` with no date both show today, with today's extras.
- A bad date in the address shows today.
- Stepping to another day from today and back keeps focus and the other sections of today.
- Pressing a day's date on the Week opens it as Day, and the Day / Week switch says Day.
- Old `#/week/<day>` links open that day.

---

### Task 1: The day in the address

**Files:** Modify `state/route.ts`, `state/address.ts`, `state/week.ts`, `state/keys.ts`, `state/types.ts`/`store.ts` (the `ui.day` field), `pages/App.tsx`. Test `state/route.test.ts`.

**Produces:** `ui.day: string | null` (the Calendar's day; null for today). `openDay(day)` goes to `#/v/calendar/day/<day>`.

- [ ] Change the route test: `#/v/calendar/day/<later>` gives `[ui.view, ui.day] = ["today", later]`; today gives `["today", null]`; week gives `["week", null, monday]` for `[view, day, weekStart]`. See it fail.
- [ ] Route sets `ui.day`; `weekDay` goes. `tabAddress` writes `/day/<ui.day ?? today>` on `today`, `/week/<monday>` on `week`. The DaySwitch reads `ui.view`.
- [ ] Commit "Calendar 1: the day in the address".

### Task 2: One Day page

**Files:** Create `pages/Day.tsx`, `Day.module.css`. Modify `pages/Today.tsx` (no heading of its own), `pages/WeekDay.tsx` (no head of its own), `pages/Week.tsx` (no single day; **This week** becomes **Today**), `pages/CurrentPage.tsx` (`today` draws `Day`).

- [ ] Browser check first (`test_week.py`): from today press **Next day**: the day's schedule and **Planned** show, **Today** shows; press **Today**: Focus shows again. See it fail.
- [ ] `Day`: `PageHead` titled with the long day; note is today's counts line and next up, or Tomorrow / Yesterday; **Previous day**, **Today** (not on today), **Next day**. Then `<Today />` or `<WeekDay day />`.
- [ ] Run `npm run check`, `npx vitest run`, `npm run build`, and the affected browser checks.
- [ ] Commit "Calendar 2: one Day page".

### Task 3: Release 0.48.0

- [ ] Version, a succinct CHANGELOG entry; every check; PR; merge when green; install and read the log.
