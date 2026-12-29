/* drop (state)
   For: what dropping a task on a list does to it. The list's data-zone picks the entry in ZONES.
   Remember: dropping within the same list only changes the order. A new kind of list needs an entry here. */
import { act } from "./api";
import { STATUSES } from "./board";
import { changeMany } from "./selection";
import { addDays, dayName, mondayOf, shortDate, todayIso } from "./dates";
import { streamById } from "./filters";
import { IMPORTANCE } from "./names";
import { changed, S, ui } from "./store";
import { placeTask } from "./planner";
import { minuteAt } from "./timegrid";
import { slotUnder } from "./slots";
import { estimateOf } from "./estimates";
import { toast } from "./toast";
import type { Dict, Item } from "./types";

export type Drop = {
  /** The zones it left and landed in. */
  from?: string;
  to: string;
  /** The tasks now either side of it. */
  after: number | null;
  before: number | null;
  sameList?: boolean;
  /** Where it was let go, for a drop on an hours grid. */
  point?: { x: number; y: number };
};

const change = (item: Item, details: Dict<unknown>) => act("PATCH", `api/items/${item.id}`, details);
const setFocus = (item: Item, focus: boolean) => act("POST", `api/items/${item.id}/markers`, { focus });
/** Focus is for today, so a task that moves off today loses it. */
const unfocus = async (item: Item) => { if (item.focus) await setFocus(item, false); };

/** Each does the change and says what happened. `rest` is what follows the colon in the zone's name. */
const ZONES: Dict<(item: Item, rest: string, drop: Drop) => Promise<string>> = {
  /** An hours grid (organisms/DayTimeline with zone): the height of the drop is its start time on that day. */
  async time(item, day, drop) {
    const grid = document.querySelector<HTMLElement>(`[data-zone="time:${day}"]`);
    if (!grid || !drop.point) return "";
    const r = grid.getBoundingClientRect();
    const minute = minuteAt(r.top, r.height, Number(grid.dataset.from), Number(grid.dataset.to), drop.point.y);
    await placeTask(day, item, minute);
    return "";  // placeTask says where it went
  },
  /** A day's schedule as a list (organisms/Schedule): the drop goes between two rows, straight after the one above (state/slots). */
  async slot(item, day, drop) {
    const zone = document.querySelector<HTMLElement>(`[data-zone="slot:${day}"]`);
    if (!zone || !drop.point) return "";
    await placeTask(day, item, slotUnder(zone, drop.point.y, estimateOf(item).m).minute);
    return "";
  },
  async focus(item) {
    await setFocus(item, true);
    return `${item.title} is a focus task today`;
  },
  async today(item) {
    await unfocus(item);
    if (item.planned_day !== todayIso()) await change(item, { planned_day: todayIso() });
    return `Planned ${item.title} for today`;
  },
  /** Coming up: the day of the task it landed beside, or tomorrow. */
  async upcoming(item, _, { after, before }) {
    const near = S.items.find((i) => i.id === after) ?? S.items.find((i) => i.id === before);
    const day = near?.planned_day && near.planned_day > todayIso() ? near.planned_day : addDays(todayIso(), 1);
    await unfocus(item);
    await change(item, { planned_day: day });
    return `Planned ${item.title} for ${dayName(day) === "Tomorrow" ? "tomorrow" : dayName(day)}`;
  },
  async day(item, day) {
    if (day !== todayIso()) await unfocus(item);
    await change(item, { planned_day: day });
    const name = dayName(day);
    const full = new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
    return `Planned ${item.title} for ${["Today", "Tomorrow"].includes(name) ? name.toLowerCase() : full}`;
  },
  async week(item, monday) {
    await unfocus(item);
    await change(item, { planned_day: null, planned_week: monday });
    return `Planned ${item.title} for ${monday === mondayOf(todayIso()) ? "this week" : `the week of ${shortDate(monday)}`}`;
  },
  async unplanned(item) {
    await unfocus(item);
    await change(item, { planned_day: null, planned_week: null });
    return `${item.title} isn't planned now`;
  },
  /** The Board's Status: In progress or Waiting, or neither for To do. */
  async status(item, value) {
    await act("POST", `api/items/${item.id}/markers`, { in_progress: value === "in_progress", waiting: value === "waiting" });
    return `${item.title} is ${STATUSES.find(([v]) => v === value)?.[1].toLowerCase() ?? value} now`;
  },
  async importance(item, value) {
    await change(item, { importance: value });
    return `${item.title} is ${IMPORTANCE.find(([v]) => v === value)?.[1].toLowerCase() ?? value} importance now`;
  },
  /** From another stream it moves here. From anywhere else it joins this one too. */
  async stream(item, id, { from }) {
    const to = Number(id), left = from?.startsWith("stream:") ? Number(from.slice(7)) : null;
    const streams = [...new Set([...item.streams.filter((s) => s !== left), to])];
    const main = item.primary_stream_id;
    await change(item, { streams, primary_stream: main !== null && main !== left && streams.includes(main) ? main : to });
    return `Moved ${item.title} to ${streamById(to)?.name ?? "that stream"}`;
  },
};

/** The one change dropping on a zone makes to every task, where there is one. */
function oneChange(to: string): Dict<unknown> | null {
  const [kind, rest = ""] = to.split(":");
  if (to === "done") return { complete: true };
  if (kind === "today") return { planned_day: todayIso() };
  if (kind === "day") return { planned_day: rest };
  if (kind === "week") return { planned_week: rest };
  if (kind === "unplanned") return { unplan: true };
  if (kind === "focus") return { focus: true };
  if (kind === "importance") return { importance: rest };
  if (kind === "status") return { status: rest };
  if (kind === "stream") return { streams: [Number(rest)] };
  return null;
}

/** Several picked tasks dropped together: one change to them all where the zone has one (one undo), else one by one in their order. */
export async function dropMany(items: Item[], drop: Drop): Promise<void> {
  const change = drop.sameList ? null : oneChange(drop.to);
  if (change) return changeMany(change, items.map((i) => i.id));
  let after = drop.after;
  for (const item of items) {
    await dropInto(item, { ...drop, after, before: after === null ? drop.before : null });
    after = item.id;
  }
}

export async function dropInto(item: Item, drop: Drop): Promise<void> {
  const { to, after, before, sameList } = drop;
  if (to === "done" && !sameList) {
    await act("POST", `api/items/${item.id}/complete`, undefined, `Completed ${item.title}`);
    return;
  }
  const [kind, rest = ""] = to.split(":");
  const said = sameList ? null : await ZONES[kind]?.(item, rest, drop);
  if (after !== null) await act("POST", "api/order", { item_id: item.id, after_id: after });
  else if (before !== null) await act("POST", "api/order", { item_id: item.id, before_id: before });
  else if (!said && ui.renderPending) changed();
  if (said) toast(said);
}
