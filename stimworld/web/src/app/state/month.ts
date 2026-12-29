/* month (state)
   For: the Calendar's Month: the weeks from this one (the first look) or a whole month, its grid of weeks, the tasks on each day, a day's load and its meetings.
   Remember: weeks start on Monday and are numbered as ISO weeks. A task sits on a day as on Week (sitsOn), so one still open from a day gone by sits on today. */
import { eventsOn } from "./agenda";
import { addDays, dueDay, mondayOf, todayIso } from "./dates";
import { estimateOf, minuteOf } from "./estimates";
import { calendarItems, visibleItems } from "./filters";
import { isWorkDay } from "./plan";
import { changed, S, ui } from "./store";
import type { Item } from "./types";
import { sitsOn } from "./week";

export type MonthWeek = { week: number; days: { day: string; inMonth: boolean }[] };

/** The whole month shown, such as "2026-12", or null for the weeks from this one (the first look). */
export const shownMonth = (): string | null => ui.month ?? null;
export const isMonth = (text: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(text);
/** A whole month, or the weeks from this one with null. */
export function goToMonth(month: string | null): void { location.hash = `#/v/calendar/month${month ? `/${month}` : ""}`; }

/** Where < and > go: from this week's weeks, to this month or the next in full; from a whole month, the month beside it. */
export function arrowTo(month: string | null, step: -1 | 1, today = todayIso()): string {
  const now = today.slice(0, 7);
  return month ? monthBeside(month, step) : step < 0 ? now : monthBeside(now, 1);
}

/** The first look at Month: five weeks from this Monday, every day in play, so the end of a month runs on into the next. */
export function weeksFromThisWeek(today = todayIso(), allWeek = true): MonthWeek[] {
  const first = mondayOf(today);
  return [0, 1, 2, 3, 4].map((n) => {
    const monday = addDays(first, n * 7);
    const days = [0, 1, 2, 3, 4, 5, 6].map((d) => addDays(monday, d)).filter((day) => allWeek || isWorkDay(day));
    return { week: isoWeek(monday), days: days.map((day) => ({ day, inMonth: true })) };
  });
}
/** "December 2026 to January 2027", or one month's name when the weeks stay in it. */
export function rollingTitle(weeks: MonthWeek[]): string {
  const all = weeks.flatMap((w) => w.days), a = all[0].day.slice(0, 7), b = all[all.length - 1].day.slice(0, 7);
  return a === b ? monthName(a) : `${monthName(a)} to ${monthName(b)}`;
}

/** The month before or after. */
export function monthBeside(month: string, step: -1 | 1): string {
  const [y, m] = month.split("-").map(Number), n = y * 12 + m - 1 + step;
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;
}

/** "December 2026". */
export const monthName = (month: string) => new Date(`${month}-15T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" });

export function isoWeek(day: string): number {
  const thursday = addDays(mondayOf(day), 3), first = `${thursday.slice(0, 4)}-01-01`;
  return Math.floor((Date.parse(`${thursday}T12:00:00`) - Date.parse(`${first}T12:00:00`)) / 86_400_000 / 7) + 1;
}

/** The weeks that cover the month, Monday first, with the days of the months beside it greyed. Days off are left out unless `allWeek`. */
export function monthGrid(month: string, allWeek: boolean): MonthWeek[] {
  const weeks: MonthWeek[] = [], last = addDays(`${monthBeside(month, 1)}-01`, -1);
  for (let monday = mondayOf(`${month}-01`); monday <= last; monday = addDays(monday, 7)) {
    const days = [0, 1, 2, 3, 4, 5, 6].map((n) => addDays(monday, n)).filter((day) => allWeek || isWorkDay(day));
    weeks.push({ week: isoWeek(monday), days: days.map((day) => ({ day, inMonth: day.slice(0, 7) === month })) });
  }
  return weeks;
}

/** The tasks on each day from `first` to `last`: open ones, and finished ones where they were. */
export function monthTasks(first: string, last: string): (day: string) => Item[] {
  const on = new Map<string, Item[]>();
  for (const item of calendarItems()) {
    const day = sitsOn(item);
    if (day && day >= first && day <= last) on.set(day, [...(on.get(day) ?? []), item]);
  }
  return (day) => [...(on.get(day) ?? [])].sort((a, b) => Number(a.status === "done") - Number(b.status === "done"));  // open first, finished after
}

/** The open tasks due on each day from `first` to `last` that sit on another day (planned elsewhere, or not at all). */
export function monthDue(first: string, last: string): (day: string) => Item[] {
  const due = new Map<string, Item[]>();
  for (const item of visibleItems()) {
    const day = item.status === "open" && item.due ? dueDay(item.due) : null;
    if (day && day >= first && day <= last && sitsOn(item) !== day) due.set(day, [...(due.get(day) ?? []), item]);
  }
  return (day) => due.get(day) ?? [];
}

/** Minutes of work on a day: none on a day off, or when only Home is shown. */
function workMinutes(day: string): number {
  if (S.context.context === "home" || !isWorkDay(day)) return 0;
  return Math.max(0, minuteOf(S.settings.work_end || "17:00") - minuteOf(S.settings.work_start || "09:00"));
}

/** The day's estimated work: "over" past its working hours, "far" past one and a half times them. */
export function dayLoad(day: string, tasks: Item[]): { minutes: number; level: "" | "over" | "far" } {
  const minutes = tasks.reduce((sum, item) => sum + estimateOf(item).m, 0), work = workMinutes(day);
  const level = !work || minutes <= work ? "" : minutes > work * 1.5 ? "far" : "over";
  return { minutes, level };
}

/** A day's all-day events by name, and how many timed ones, from the calendars shown for Home, Work or both. */
export function monthMeetings(day: string): { allDay: string[]; timed: number } {
  const { context } = S.context, events = eventsOn(day);
  return {
    allDay: events.filter((e) => e.all_day).map((e) => e.title),
    timed: events.filter((e) => !e.all_day && (context === "both" || e.context === context)).length,
  };
}

export function setMonthColour(by: "stream" | "context"): void { ui.monthColour = by; changed(); }
