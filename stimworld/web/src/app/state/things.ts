/* things (state)
   For: finding the home's places and things by number, and saying where one is.
   Remember: a thing's parent is the place it's in, up to the home itself. */
import { S } from "./store";
import type { Item, State, Thing } from "./types";

export function register(): State["register"] {
  return S?.register ?? { things: [], ties: [], fields: [], labels: {}, views: [], files: [], files_ready: false };
}
export function thingById(id: number | null | undefined): Thing | undefined { return register().things.find((t) => t.id === id); }

/** The names from the home down to it, such as ["Home", "Upstairs", "Study"]. */
export function thingPath(id: number | null): string[] {
  const names: string[] = [];
  for (let t = thingById(id), depth = 0; t && depth < 20; t = thingById(t.parent_id), depth++) names.unshift(t.name);
  return names;
}
/** The last two of those, "Upstairs › Study", for a task about something. */
export function whereLabel(item: Pick<Item, "thing_id">): string { return thingPath(item.thing_id).slice(-2).join(" › "); }
