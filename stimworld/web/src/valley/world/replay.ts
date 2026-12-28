/* replay (world)
   For: the week being replayed: its data from Stimworld, where the playhead is, how fast it plays, and what it adds up to so far.
   Remember: the playhead counts hours from Monday midnight (0 to 168). Call changed() after changing REPLAY. Only tools/replay plays it. */

export type ReplayEvent = {
  kind: "done" | "focus" | "slipped" | "built"; day: number; hour: number;
  id?: number; title?: string; ctx?: "home" | "work"; stream?: string; points?: number; importance?: string; minutes?: number;
  added?: number; roads?: number; plots?: number; props?: string[];
};
export type ReplayTask = { id: number; title: string; ctx: "home" | "work"; stream: string; planned_day?: string | null };
export type ReplayWeek = {
  week: string; this_week: boolean; now: { day: number; hour: number } | null;
  days: { date: string; supplies: number; logged_minutes: number; capacity_minutes: number }[];
  events: ReplayEvent[];
  summary: { done: number; by_stream: Record<string, number>; logged_minutes: number; capacity_minutes: number; carried: ReplayTask[];
    next_week: { date: string; planned_minutes: number; capacity_minutes: number }[] };
};

/** How long a day takes at normal speed, in seconds. */
export const SECONDS_A_DAY = 10;
export const SPEEDS = [1, 2, 4] as const;

export const REPLAY = {
  on: false, loading: false, error: "",
  data: null as ReplayWeek | null,
  at: 0, playing: false, speed: 1 as (typeof SPEEDS)[number], ended: false,
  /** Tasks on the end card already planned, sent back or dropped. */
  handled: {} as Record<number, string>,
};

export const hourOf = (p: { day: number; hour: number }) => p.day * 24 + p.hour;
/** Where the replay stops: the end of the week, or now for the week you're in. */
export const endOf = (w: ReplayWeek) => (w.now ? hourOf(w.now) : 168);

/** Supplies earned by the playhead: whole days by their total, the day under way by what's been finished in it. */
export function suppliesAt(w: ReplayWeek, at: number): number {
  const day = Math.floor(at / 24);
  let n = w.days.slice(0, day).reduce((sum, d) => sum + d.supplies, 0);
  if (day < 7) {
    const sofar = w.events.filter((e) => e.kind === "done" && e.day === day && hourOf(e) <= at).reduce((s, e) => s + (e.points ?? 0), 0);
    n += Math.min(w.days[day]?.supplies ?? 0, sofar);
  }
  return n;
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export function clockLabel(at: number): string {
  if (at >= 168) return "End of Sunday";
  const day = Math.floor(at / 24), h = at - day * 24, hh = Math.floor(h), mm = Math.round((h - hh) * 60);
  const twelve = hh % 12 === 0 ? 12 : hh % 12;
  return `${DAYS[day]} ${twelve}${mm ? `:${String(mm).padStart(2, "0")}` : ""}${hh < 12 ? "am" : "pm"}`;
}
export const dayName = (n: number) => FULL[n] ?? "";
