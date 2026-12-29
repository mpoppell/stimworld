/* plan (state)
   For: how full a day is: its working hours, meetings, tasks with a time, and what's still free.
   Remember: everything here is in minutes since midnight. For today, time already gone isn't free. */
import { dayAgenda } from "./agenda";
import { minutes, now, timeOfDay, todayIso } from "./dates";
import { type Estimate, estimateOf, minuteOf } from "./estimates";
import { inContext } from "./filters";
import { S } from "./store";
import type { Context, Dict, Item } from "./types";

/** Times snap to a quarter of an hour, and a shorter gap isn't worth offering. */
export const SNAP = 15;

type Span = [from: number, to: number];
type Block = { start: number; end: number };
export type DayPlan = {
  day: string; isToday: boolean; from: number; to: number; nowM: number; open: number;
  meetings: (Block & { title: string; join: string | null; context: Context })[];
  tasks: (Block & { item: Item; est: Estimate })[];
  /** Each stretch of a timer on a task that started this day: fixed, drawn like a done task. One still running ends now. */
  worked: (Block & { item: Item; running: boolean; worked: number })[];  // worked: minutes actually worked, without breaks
  /** The task the timer is on, through its breaks too: its worked time takes the place of its planned block. */
  timing: number | null;
  /** Doses and each reminded task's first reminder: moments, not blocks. `until` is where its line ends in Hours (a reminder: when it was done). */
  moments: Moment[];
  free: number; planned: number; gaps: Span[];
};

/** A record's task: from the lists, or, for one finished too long ago to be in them, from what the record carries. */
function taskOf(r: { item_id: number; title?: string; contexts?: string[] }): Item | null {
  const item = S.items.find((i) => i.id === r.item_id);
  if (item || r.title === undefined) return item ?? null;
  return { id: r.item_id, title: r.title, contexts: r.contexts ?? [], status: "done" } as unknown as Item;
}

/** Another day it was done: its weekday within the week, else its date (a weekday further on could be any week). */
function doneOn(done: Date, day: string): string {
  const days = (+done - +new Date(`${day}T00:00:00`)) / 86_400_000;
  return done.toLocaleDateString(undefined, days < 7 ? { weekday: "short" } : { day: "numeric", month: "short" });
}

export type Moment = { kind: "dose" | "reminder"; id: number; minute: number; until: number | null; title: string; note: string };

const DOSE_NOTE: Dict<string> = { skipped: "skipped", missed: "missed", due: "due", later: "later" };

/** The day's doses (Everything accounts only get Health) and the tasks first reminded that day, in time order. */
/** `minute` drops the seconds: a moment reads as the clock showed it. */
function momentsOn(day: string, minute: (when: string | Date) => number, nowM: number): Moment[] {
  const names = new Map((S.health?.medicines ?? []).map((m) => [m.id, m.name]));
  const doses = (S.health?.dose_days ?? []).filter((d) => d.day === day).map((d): Moment => ({
    kind: "dose", id: d.medicine_id, minute: minuteOf(d.time), until: null, title: names.get(d.medicine_id) ?? "A medicine",
    note: d.status === "taken" ? `taken ${d.taken_at ? timeOfDay(new Date(d.taken_at)) : ""}`.trim() : DOSE_NOTE[d.status] ?? d.status }));
  const reminders = (S.reminders ?? []).flatMap((r): Moment[] => {
    const item = taskOf(r), at = minute(r.at);
    if (!item || !inContext(item) || at < 0 || at >= 24 * 60) return [];
    const done = r.done ? minute(r.done) : null, doneToday = done !== null && done < 24 * 60;
    const note = r.later ? "later" : r.done ? `done ${doneToday ? timeOfDay(new Date(r.done)) : doneOn(new Date(r.done), day)}` : "not done yet";
    const until = r.later ? null : r.done ? (doneToday ? done : 24 * 60) : nowM >= 0 ? nowM : 24 * 60;
    return [{ kind: "reminder", id: item.id, minute: at, until, title: item.title, note }];
  });
  return [...doses, ...reminders].sort((a, b) => a.minute - b.minute);
}

export function isWorkDay(day: string): boolean {
  const weekday = (new Date(`${day}T12:00:00`).getDay() + 6) % 7;  // Monday is 0, as in Home Assistant's settings
  return (S.settings.working_days || [0, 1, 2, 3, 4]).includes(weekday);
}

/** What's left of the spans once the blocks are taken out. */
function without(spans: Span[], blocks: Block[]): Span[] {
  return blocks.reduce((left, b) => left.flatMap(([a, z]): Span[] => {
    if (b.end <= a || b.start >= z) return [[a, z]];
    return ([[a, b.start], [b.end, z]] as Span[]).filter(([x, y]) => y > x);
  }), spans);
}

export function dayPlan(day = todayIso()): DayPlan {
  const { settings } = S;
  const working = S.context.context !== "home" && isWorkDay(day);
  let from = working ? minuteOf(settings.work_start || "09:00") : 8 * 60;
  let to = working ? minuteOf(settings.work_end || "17:00") : 21 * 60;
  const midnight = +new Date(`${day}T00:00:00`);
  const minute = (when: string | Date) => Math.round((+new Date(when) - midnight) / 60_000);
  const meetings = dayAgenda(day).list.filter((e) => !e.task)
    .map((e) => ({ title: e.title, start: Math.max(0, minute(e.start)), end: Math.min(24 * 60, minute(e.end)), join: e.join ?? null, context: e.context }))
    .filter((e) => e.end > e.start);
  for (const e of meetings) { from = Math.min(from, e.start); to = Math.max(to, e.end); }
  const isToday = day === todayIso();
  const nowM = isToday ? minute(now()) : -1;
  const worked = (S.worked ?? []).flatMap((w) => {
    const item = taskOf(w), start = minute(w.start);
    if (!item || !inContext(item) || start < 0 || start >= 24 * 60) return [];  // on the day it started
    const end = Math.max(start, Math.min(24 * 60, minute(w.end ?? now())));
    const since = w.end ? 0 : Math.max(0, (+now() - +new Date(S.now)) / 1000);  // a running one keeps counting between updates
    return [{ item, start, end, running: !w.end, worked: w.seconds === undefined ? end - start : Math.round((w.seconds + since) / 60) }];
  });
  const onTimer = S.timer?.status && S.timer.status !== "idle" ? (S.timer.item_id as number | null) ?? null : null;
  const timing = onTimer !== null && worked.some((w) => w.item.id === onTimer) ? onTimer : null;  // its records take the place of its planned block
  const tasks = S.items.filter((i) => (i.status === "open" || i.status === "done") && inContext(i) && i.planned_day === day && i.planned_time && i.id !== timing)
    .map((item) => { const est = estimateOf(item), start = minuteOf(item.planned_time!); return { item, start, end: start + est.m, est }; })
    .sort((a, b) => a.start - b.start);
  const open = Math.max(from, isToday ? Math.ceil(nowM / 5) * 5 : from);
  const spans = without(open < to ? [[open, to]] : [], meetings);
  const free = spans.reduce((sum, [a, z]) => sum + z - a, 0);
  const others = S.items.filter((i) => i.status === "open" && !inContext(i) && i.planned_day === day && i.planned_time)
    .map((item) => { const est = estimateOf(item), start = minuteOf(item.planned_time!); return { item, start, end: start + est.m, est }; });
  // a finished task stays drawn, but its time is free again; the other context's tasks aren't drawn, but their time is taken
  const busy = [...tasks.filter((t) => t.item.status === "open"), ...others];
  const planned = tasks.filter((t) => t.item.status === "open").reduce((sum, t) => sum + Math.max(0, Math.min(t.end, to) - Math.max(t.start, open)), 0);
  const gaps = without(spans, [...busy, ...worked]).filter(([a, z]) => z - a >= SNAP);
  return { day, isToday, from, to, nowM, open, meetings, tasks, worked, timing, moments: momentsOn(day, (when) => Math.floor((+new Date(when) - midnight) / 60_000), nowM), free, planned, gaps };
}

export function planSummary(p: DayPlan): string {
  if (!p.free && !p.planned) return p.isToday && p.nowM >= p.to ? "Your hours are over for today." : "No free time in your hours.";
  const spare = p.free - p.planned;
  return [`${minutes(p.free)} free`, p.planned && `${minutes(p.planned)} planned`,
    spare >= 0 ? `${minutes(spare)} to spare` : `${minutes(-spare)} more than fits`].filter(Boolean).join(", ");
}
