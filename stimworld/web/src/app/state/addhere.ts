/* addhere (state)
   For: putting a task straight into a place (Focus, today, a day, a stream, a time) from its +, new or one you already have.
   Remember: a place is a drop zone's name (focus, today, day:<day>, stream:<id>, time:<day>), and an existing task goes in the way a drag
   would put it (state/drop). A task already there isn't offered. */
import { act } from "./api";
import { todayIso } from "./dates";
import { dropInto } from "./drop";
import { streamById } from "./filters";
import { placeTask } from "./planner";
import { quickContext } from "./quick";
import { S } from "./store";
import type { Item } from "./types";

const [kindOf, restOf] = [(zone: string) => zone.split(":")[0], (zone: string) => zone.split(":").slice(1).join(":")];

/** Whether a task is already in that place. */
function there(item: Item, zone: string): boolean {
  const kind = kindOf(zone), rest = restOf(zone);
  if (kind === "focus") return Boolean(item.focus);
  if (kind === "today") return item.planned_day === todayIso() || Boolean(item.focus);
  if (kind === "day") return item.planned_day === rest;
  if (kind === "stream") return (item.streams ?? []).includes(Number(rest));
  if (kind === "time") return item.planned_day === rest && Boolean(item.planned_time);
  return false;
}

/** Open tasks whose title holds the text and aren't there yet: titles that start with it first, then the rest, as listed. */
export function findToAdd(text: string, zone: string, max = 6): Item[] {
  const want = text.trim().toLowerCase();
  if (!want) return [];
  const found = S.items.filter((i) => i.status === "open" && i.title.toLowerCase().includes(want) && !there(i, zone));
  const starts = (i: Item) => (i.title.toLowerCase().startsWith(want) ? 0 : 1);
  return [...found].sort((a, b) => starts(a) - starts(b)).slice(0, max);
}

/** Put a task you already have into the place. `minute` gives a time, for a time place. */
export async function putHere(zone: string, item: Item, minute?: number): Promise<void> {
  if (kindOf(zone) === "time") {
    await placeTask(restOf(zone), item, minute ?? null);
    return;
  }
  await dropInto(item, { to: zone, after: null, before: null, sameList: false });
}

/** Make a new task in the place. Says whether it was made (act says why not). */
export async function addNewHere(zone: string, title: string, minute?: number): Promise<boolean> {
  const kind = kindOf(zone), rest = restOf(zone);
  const day = kind === "day" || kind === "time" ? rest : kind === "stream" ? undefined : todayIso();
  const tag = kind === "stream" ? ` #${streamById(Number(rest))?.key ?? ""}` : "";
  try {
    const { item } = await act("POST", "api/quick-add", { text: `${title}${tag}`, context: quickContext(), ...(day ? { planned_day: day } : {}) });
    if (kind === "focus" || (kind === "time" && minute !== undefined)) await putHere(zone, item, minute);
    return true;
  } catch { return false; }  // act said why
}
