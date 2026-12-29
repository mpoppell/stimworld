/* agenda (state)
   For: a day's calendar events, with the tasks that have a time among them.
   Remember: the server reads calendars for this week and next only. Ask calendarCovers before saying a day is empty. */
import { addDays, dayName, minutes, now, timeOfDay, todayIso } from "./dates";
import { estimateOf } from "./estimates";
import { inContext } from "./filters";
import { S } from "./store";
import type { AgendaEvent, Context, Item } from "./types";

/** An event cut to one day: `began` the day before, or `continues` into the next. */
export type DayEvent = AgendaEvent & { began?: boolean; continues?: boolean };
/** A line in the day's schedule: an event, or a task due or planned at a time. */
export type Entry = (DayEvent & { task?: undefined; planned?: undefined }) | TaskEntry;
export type TaskEntry = {
  task: Item; planned?: boolean; title: string; start: string; end: string; all_day: false; context: Context;
  began?: undefined; continues?: undefined; location?: undefined; join?: undefined; link?: undefined; link_app?: undefined;
};

export function eventsOn(day: string): DayEvent[] {
  const start = new Date(`${day}T00:00:00`), end = new Date(`${addDays(day, 1)}T00:00:00`);
  const out: DayEvent[] = [];
  for (const e of S.agenda?.events ?? []) {
    if (e.all_day) { if (e.start <= day && day <= e.end) out.push(e); continue; }
    const from = new Date(e.start), to = new Date(e.end);
    const inside = from < end && (to > start || (+to === +from && from >= start));
    if (!inside) continue;
    out.push({
      ...e, start: (from < start ? start : from).toISOString(), end: (to > end ? end : to).toISOString(), began: from < start, continues: to > end,
    });
  }
  return out;
}

export function calendarCovers(day: string): boolean {
  const { first, last } = S.agenda ?? {};
  return Boolean(first && first <= day && day <= last);
}

export function dayAgenda(day = todayIso()): { allDay: DayEvent[]; list: Entry[] } {
  const { context } = S.context;
  const all = eventsOn(day);
  // events at a time follow Home and Work; all-day ones show in every view, coloured by their side
  const events = all.filter((e) => !e.all_day && (context === "both" || e.context === context));
  const open = S.items.filter((i) => i.status === "open" && inContext(i));
  const due = open.filter((i) => i.due && i.due.length > 10)
    .map((i) => ({ i, at: new Date(i.due!) }))
    .filter(({ at }) => !Number.isNaN(+at) && at.toLocaleDateString("en-CA") === day)
    .map(({ i, at }): TaskEntry => ({ task: i, title: i.title, start: at.toISOString(), end: at.toISOString(), all_day: false, context: i.contexts[0] }));
  const timed = S.items.filter((i) => (i.status === "open" || i.status === "done") && inContext(i));  // a finished task stays in its place, ticked
  const planned = timed.filter((i) => i.planned_day === day && i.planned_time)
    .map((i): TaskEntry => {
      const start = new Date(`${day}T${i.planned_time}:00`);
      return { task: i, planned: true, title: i.title, start: start.toISOString(),
        end: new Date(+start + estimateOf(i).m * 60_000).toISOString(), all_day: false, context: i.contexts[0] };
    });
  const list = [...events, ...due, ...planned].sort((a, b) => +new Date(a.start) - +new Date(b.start));
  return { allDay: all.filter((e) => e.all_day), list };
}

/** What's on now, or what's next and how soon. Empty when the rest of the day is clear. */
export function nextUp(): string {
  const { list } = dayAgenda();
  const t = now();
  const current = list.find((e) => !e.task && new Date(e.start) <= t && new Date(e.end) > t);
  if (current) return `Now: ${current.title}, until ${timeOfDay(new Date(current.end))}`;
  const next = list.find((e) => new Date(e.start) > t);
  if (!next) return "";
  const wait = Math.round((+new Date(next.start) - +t) / 60_000);
  return `Next: ${next.title} at ${timeOfDay(new Date(next.start))}${wait <= 120 ? ` (in ${minutes(Math.max(wait, 1))})` : ""}`;
}

/** "Friday", or "Friday 2:00 pm" for an event at a time. */
export function eventWhen(event: Pick<AgendaEvent, "start" | "all_day">): string {
  const day = dayName(event.start.slice(0, 10));
  return event.all_day || event.start.length <= 10 ? day : `${day} ${timeOfDay(new Date(event.start))}`;
}
