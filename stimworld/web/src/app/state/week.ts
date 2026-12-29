/* week (state)
   For: which week and day the Week page shows, and which tasks sit where in it.
   Remember: a week is named by its Monday. ui.weekStart is empty for this week, so the page moves on by itself at midnight on Sunday. */
import { act } from "./api";
import { addDays, dayName, dueDay, mondayOf, shortDate, todayIso } from "./dates";
import { calendarItems } from "./filters";
import { isWorkDay } from "./plan";
import { quickContext } from "./quick";
import { saved } from "./saved";
import { changed, S, ui } from "./store";
import { toast } from "./toast";
import type { Item } from "./types";

export function shownWeek(): string { return ui.weekStart || mondayOf(todayIso()); }
export function goToWeek(monday: string): void {
  ui.weekStart = monday === mondayOf(todayIso()) ? null : monday;
  ui.phoneDay = null;
  changed();
}
/** Its name when it has one, "This week", and its days, "21 Dec to 27 Dec". */
export function weekName(monday: string): { name: string; range: string } {
  const now = mondayOf(todayIso());
  const names = { [now]: "This week", [addDays(now, 7)]: "Next week", [addDays(now, -7)]: "Last week" };
  return { name: names[monday] ?? "", range: `${shortDate(monday)} to ${shortDate(addDays(monday, 6))}` };
}

/** Whether Week leaves out the days off. Chosen apart for Home, Work and Both, and Work starts that way. */
export function onlyWorkDays(): boolean {
  const { context } = S.context;
  return saved.get(`sw.weekdays.${context}`, context === "work" ? "work" : "all") === "work";
}
export function showDays(which: string): void { saved.set(`sw.weekdays.${S.context.context}`, which); changed(); }

/** Open one day, on a page of its own. */
export function openDay(day: string): void { location.hash = `#/v/calendar/day/${day}`; }
/** The day before or after, passing over days off when only work days show. */
export function dayBeside(day: string, step: -1 | 1): string {
  let next = addDays(day, step);
  if (onlyWorkDays()) for (let n = 0; n < 7 && !isWorkDay(next); n++) next = addDays(next, step);
  return next;
}
/** On a phone, one day of the board shows: the one picked, else today, else the first. */
export function phoneDay(shown: string[]): string { return [ui.phoneDay, todayIso()].find((day) => shown.includes(day)) ?? shown[0]; }
export function pickPhoneDay(day: string): void { ui.phoneDay = day; changed(); }

/** The day a task sits on: the one it's planned for, or the one it's due when it has no plan. */
export function sitsOn(item: Item): string | null {
  if (item.status === "done") return item.planned_day ?? (item.completed_at ? new Date(item.completed_at).toLocaleDateString("en-CA") : null);  // stays where it was, ticked
  if (item.planned_day) return item.planned_day < todayIso() ? todayIso() : item.planned_day;  // still open from before, so it's today's now
  return item.due && !item.planned_week ? dueDay(item.due) : null;
}

/** The tasks of a week: those on each day (finished ones stay, ticked), those for any day, and the open ones that aren't planned at all. */
export function weekTasks(monday: string) {
  const shown = calendarItems(), open = shown.filter((i) => i.status === "open");
  const sunday = addDays(monday, 6);
  const thisWeek = (day: string | null) => Boolean(day && day >= monday && day <= sunday);
  return {
    onDay: (day: string) => shown.filter((i) => sitsOn(i) === day),
    anyDay: open.filter((i) => !i.planned_day && i.planned_week === monday),
    unplanned: open.filter((i) => !i.planned_day && !i.planned_week && !thisWeek(sitsOn(i))),
  };
}

/** Add a task to a day. Says whether it worked. */
export async function addOnDay(day: string, title: string): Promise<boolean> {
  try {
    const { item } = await act("POST", "api/quick-add", { text: title, context: quickContext(), planned_day: day });
    toast(`Added ${item.title} on ${dayName(day)}`);
    return true;
  } catch { return false; }  // act said why
}
