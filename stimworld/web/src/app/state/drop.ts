/* drop (state)
   For: what dropping a task on a list does to it. The list's data-zone picks the entry in ZONES.
   Remember: dropping within the same list only changes the order. A new kind of list needs an entry here. */
import { act } from "./api";
import { addDays, dayName, mondayOf, shortDate, todayIso } from "./dates";
import { streamById } from "./filters";
import { IMPORTANCE } from "./names";
import { changed, S, ui } from "./store";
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
};

const change = (item: Item, details: Dict<unknown>) => act("PATCH", `api/items/${item.id}`, details);
const setFocus = (item: Item, focus: boolean) => act("POST", `api/items/${item.id}/markers`, { focus });
/** Focus is for today, so a task that moves off today loses it. */
const unfocus = async (item: Item) => { if (item.focus) await setFocus(item, false); };

/** Each does the change and says what happened. `rest` is what follows the colon in the zone's name. */
const ZONES: Dict<(item: Item, rest: string, drop: Drop) => Promise<string>> = {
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
