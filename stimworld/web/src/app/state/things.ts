/* things (state)
   For: finding the home's places and things by number, and saying where one is.
   Remember: a thing's parent is the place it's in, up to the home itself. */
import { S } from "./store";
import type { Dict, Item, State, Thing } from "./types";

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

/* ----- what each is, and how they sit together ----- */
export const THING_KINDS: Dict<{ name: string; icon: string }> = {
  home: { name: "Home", icon: "home" }, floor: { name: "Floor", icon: "layers" }, room: { name: "Room", icon: "meeting_room" },
  zone: { name: "Zone", icon: "crop_free" }, outside: { name: "Outside", icon: "park" }, place: { name: "Other place", icon: "location_on" },
  person: { name: "Person", icon: "person" }, thing: { name: "Thing", icon: "inventory_2" }, plant: { name: "Plant", icon: "potted_plant" },
  group: { name: "Group", icon: "category" },
};
export const THING_STATUS: Dict<string> = { owned: "Owned", wishlist: "Wish list", sell: "To sell", lent: "Lent", gone: "Gone" };
export const kindOf = (thing: Pick<Thing, "kind">) => THING_KINDS[thing.kind] ?? THING_KINDS.thing;
const PLACES = ["home", "floor", "outside", "room", "zone", "place", "person"];
export const isPlace = (kind: string) => PLACES.includes(kind);
/** What's usually added inside one of these: a floor in a home, a room on a floor. */
export const kindInside = (kind: string) => ({ home: "floor", floor: "room", outside: "room", room: "zone" } as Dict<string>)[kind] ?? "thing";

/** What's straight inside it, places first. With null, whatever isn't inside anything. */
export function thingKids(id: number | null): Thing[] {
  return register().things.filter((t) => (t.parent_id || null) === (id || null) && t.id !== id)
    .sort((a, b) => Number(!isPlace(a.kind)) - Number(!isPlace(b.kind)) || a.sort_order - b.sort_order || a.name.localeCompare(b.name));
}
/** Everything inside it, however deep. */
export function thingBelow(id: number): Set<number> {
  const found = new Set<number>();
  const look = (inside: number) => { for (const kid of thingKids(inside)) if (!found.has(kid.id)) { found.add(kid.id); look(kid.id); } };
  look(id);
  return found;
}
/** Tasks about it, and with `deep` about anything inside it. A group's tasks include its members'. */
export function tasksAt(id: number, deep = false): Item[] {
  const at = new Set([id, ...(deep ? thingBelow(id) : [])]);
  for (const tie of register().ties) if (tie.kind === "member_of" && tie.to_id === id) at.add(tie.from_id);
  return S.items.filter((i) => i.thing_id && at.has(i.thing_id));
}
/** Every place and thing in the order of the tree, indented, to choose from. */
export function thingOptions(leaveOut?: number): [id: string, name: string][] {
  const options: [string, string][] = [];
  const look = (inside: number | null, depth: number) => {
    for (const t of thingKids(inside)) {
      if (t.id === leaveOut) continue;
      options.push([String(t.id), `${"\u2003".repeat(depth)}${t.name}${t.status !== "owned" ? ` (${THING_STATUS[t.status]})` : ""}`]);
      look(t.id, depth + 1);
    }
  };
  look(null, 0);
  return options;
}
