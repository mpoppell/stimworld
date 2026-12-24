/* thing-connect (state)
   For: the ways to connect a place or thing to a task or another thing, what can be picked for each, and doing it.
   Remember: a connection between two things is a "tie". Being inside something isn't one: that's the thing's parent. */
import { act, api, ask } from "./api";
import { S } from "./store";
import { kindOf, register, thingBelow, thingById, thingPath } from "./things";
import { toast } from "./toast";
import type { Thing } from "./types";

/** What to call each kind of tie, from either end. */
export const TIES: Record<string, { out: string; back: string }> = {
  connects_via: { out: "Connects via", back: "Connected to it" },
  member_of: { out: "In group", back: "In this group" },
  lent_to: { out: "Lent to", back: "Has borrowed" },
};

export type ThingWay = { id: "task" | "inside" | "contains" | "connects_via" | "member_of" | "lent_to"; text: string; search: string; help: (name: string) => string };
const PLACES = "Search places and things";
export const THING_WAYS: ThingWay[] = [
  { id: "task", text: "Task here", search: "Search tasks", help: (name) => `Choose or add a task about ${name}.` },
  { id: "inside", text: "Inside", search: PLACES, help: (name) => `Choose where ${name} is: a room, a zone, or a thing it's kept in or part of.` },
  { id: "contains", text: "Put inside it", search: PLACES, help: (name) => `Choose something that's inside ${name} or part of it.` },
  { id: "connects_via", text: "Connects via", search: PLACES, help: (name) => `Choose the hub or bridge ${name} works through.` },
  { id: "member_of", text: "In a group", search: "Search groups", help: () => "Choose or add a group, like \"Water plants\". A task on the group counts for everything in it." },
  { id: "lent_to", text: "Lent to", search: "Search people", help: (name) => `Choose or add the person who has ${name}. It shows as Lent until you remove this.` },
];

export type ThingPick = { key: string; icon: string; text: string; note?: string; fresh?: boolean; run: () => Promise<unknown> };

/** What a search finds for this way of connecting, and a way to add it when nothing has that name. */
export function thingPicks(thing: Thing, way: ThingWay["id"], search: string): ThingPick[] {
  const typed = search.trim(), q = typed.toLowerCase();
  return way === "task" ? taskPicks(thing, typed, q) : otherPicks(thing, way, typed, q);
}

/** The closest match first: the earlier the word appears in the name, the better. */
function nearest<T>(list: T[], name: (one: T) => string, q: string): T[] {
  return q ? [...list].sort((a, b) => name(a).toLowerCase().indexOf(q) - name(b).toLowerCase().indexOf(q)) : list;
}

function taskPicks(thing: Thing, typed: string, q: string): ThingPick[] {
  const open = S.items.filter((i) => i.status === "open");
  const putHere = (id: number, said: string) => act("POST", `api/items/${id}/where`, { thing_id: thing.id }, said);
  const picks: ThingPick[] = nearest(open.filter((i) => i.thing_id !== thing.id && i.title.toLowerCase().includes(q)), (i) => i.title, q).slice(0, 8).map((i) => {
    const at = thingById(i.thing_id);
    return { key: `${i.id}`, icon: "radio_button_unchecked", text: i.title, note: at && `Now at ${at.name}`, run: () => putHere(i.id, `${i.title} is at ${thing.name}`) };
  });
  if (q && !open.some((i) => i.title.toLowerCase() === q)) {
    picks.push({ key: "new", icon: "add", fresh: true, text: `Add “${typed}” as a new task`, run: () => addTaskAt(thing, typed) });
  }
  return picks;
}
export async function addTaskAt(thing: Pick<Thing, "id" | "name">, title: string): Promise<void> {
  const made = await ask("POST", "api/items", { title, context: "home" });
  await act("POST", `api/items/${made.item.id}/where`, { thing_id: thing.id }, `Added ${title} at ${thing.name}`);
}

function otherPicks(thing: Thing, way: Exclude<ThingWay["id"], "task">, typed: string, q: string): ThingPick[] {
  const { things } = register();
  const leaveOut = new Set([thing.id]);
  if (way === "inside") for (const id of thingBelow(thing.id)) leaveOut.add(id);  // it can't go inside itself
  if (way === "contains") for (let up = thingById(thing.parent_id), n = 0; up && n < 20; up = thingById(up.parent_id), n++) leaveOut.add(up.id);
  const only = { member_of: "group", lent_to: "person" }[way as string];

  const connect = (other: Thing) => {
    if (way === "inside") return act("PATCH", `api/things/${thing.id}`, { parent_id: other.id }, `${thing.name} is inside ${other.name}`);
    if (way === "contains") return act("PATCH", `api/things/${other.id}`, { parent_id: thing.id }, `${other.name} is inside ${thing.name}`);
    return act("POST", "api/ties", { kind: way, from_id: thing.id, to_id: other.id }, `${thing.name}: ${THING_WAYS.find((w) => w.id === way)!.text.toLowerCase()} ${other.name}`);
  };
  const add = async () => {
    const made = await api("POST", "api/things", { name: typed, kind: only ?? "thing", ...(way === "contains" && { parent_id: thing.id }) });
    if (way !== "contains") return connect(made.thing);
    toast(`Added ${typed} inside ${thing.name}`);
    return act("GET", "api/state");
  };
  const matches = things.filter((t) => !leaveOut.has(t.id) && (!only || t.kind === only)
    && (t.name.toLowerCase().includes(q) || String(t.details?.botanical_name ?? "").toLowerCase().includes(q)));
  const picks: ThingPick[] = nearest(matches.sort((a, b) => a.name.localeCompare(b.name)), (t) => t.name, q).slice(0, q ? 10 : 8).map((t) => ({
    key: `${t.id}`, icon: kindOf(t).icon, text: t.name, run: () => connect(t),
    note: [kindOf(t).name, thingPath(t.id).slice(0, -1).slice(-2).join(" › ")].filter(Boolean).join(" in "),
  }));
  if (q && !things.some((t) => t.name.toLowerCase() === q)) {
    picks.push({ key: "new", icon: "add", fresh: true, text: `Add “${typed}” as a new ${only ?? "thing"}`, run: add });
  }
  return picks;
}

export type Tie = { id: number; kind: string; from_id: number; to_id: number };
/** Its ties in groups, each with its name and the things at the other end. */
export function tiesOf(id: number): { name: string; ties: { tie: Tie; other: Thing }[] }[] {
  const all = register().ties as Tie[];
  return Object.entries(TIES).flatMap(([kind, names]) => [
    { name: names.out, ties: all.filter((t) => t.kind === kind && t.from_id === id).map((tie) => ({ tie, other: thingById(tie.to_id)! })) },
    { name: names.back, ties: all.filter((t) => t.kind === kind && t.to_id === id).map((tie) => ({ tie, other: thingById(tie.from_id)! })) },
  ]).map((g) => ({ ...g, ties: g.ties.filter((t) => t.other) })).filter((g) => g.ties.length);
}
export function removeTie(tie: Tie): void { act("DELETE", `api/ties/${tie.id}`, undefined, "Connection removed"); }
