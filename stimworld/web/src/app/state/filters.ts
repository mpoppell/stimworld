/* filters (state)
   For: which tasks to show, in what order, and which marker gives a task its coloured edge.
   Remember: a task with no Home or Work of its own shows in both. */
import { todayIso } from "./dates";
import { S, ui } from "./store";
import type { Item, Stream } from "./types";
import { matchesView } from "./view-match";

export function streamById(id: number): Stream | undefined { return S.streams.find((s) => s.id === id); }

export function inContext(item: Pick<Item, "contexts">): boolean {
  const { context } = S.context;
  return context === "both" || !item.contexts.length || item.contexts.includes(context);
}

function matchesFilter(item: Item): boolean {
  const f = ui.filter;
  if (f === "done") return item.status === "done";
  // today's finished work stays in view, greyed, so the day's progress shows
  if (item.status === "done") return (f === "all" || f === "today") && (item.completed_at ?? "") >= `${todayIso()}T00:00`;
  return f === "all" || Boolean(item[f as keyof Item]);
}

export function matchesSearch(item: Item): boolean {
  const words = ui.search.trim().toLowerCase();
  return !words || item.title.toLowerCase().includes(words) || (item.description || "").toLowerCase().includes(words);
}

const time = (iso: string | null) => new Date(iso || 0).getTime();
/** What each order goes by, highest first. Ties keep your own order. */
const ORDERS: Record<string, (item: Item) => number> = {
  score: (i) => i.source_rank ?? -Infinity,  // Asana's order, from your fields
  updated: (i) => time(i.source_updated_at || i.updated_at),
  due: (i) => -time(i.due || i.planned_day || "9999-12-31"),
};

export function visibleItems(): Item[] {
  const items = S.items.filter((i) => inContext(i) && matchesFilter(i) && matchesSearch(i) && matchesView(i));
  const by = ORDERS[ui.sort];
  return by ? items.sort((a, b) => by(b) - by(a) || 0) : items;
}

/** As visibleItems, for the calendar: finished tasks of any day stay in their place, not only today's. */
export function calendarItems(): Item[] {
  const f = ui.filter;
  const items = S.items.filter((i) => inContext(i) && matchesSearch(i) && matchesView(i)
    && (i.status === "done" ? f === "all" || f === "today" || f === "done" : i.status === "open" && matchesFilter(i)));
  const by = ORDERS[ui.sort];
  return by ? items.sort((a, b) => by(b) - by(a) || 0) : items;
}

/** The marker that colours the edge of a task: the most pressing one it has. */
export function marker(item: Item): string {
  if (item.status !== "open") return "";
  return ["waiting", "in_progress", "focus", "today", "ongoing"].find((name) => item[name as keyof Item]) ?? "";
}
