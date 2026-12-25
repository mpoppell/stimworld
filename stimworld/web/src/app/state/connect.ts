/* connect (state)
   For: the ways tasks, things and meetings can be connected, finding something to connect to, and doing it.
   Remember: each connection has two ends, a and b. A choice marked `back` puts what's picked first, so "Get on" is "To get" seen from the other end. */
import { act, api } from "./api";
import type { AgendaEvent, Item } from "./types";

export type EndKind = "task" | "thing" | "meeting" | "medicine";  // a medicine is Health's: only Everything accounts see one
export type End = { kind: EndKind; id: number; title: string; sub?: string };

/** What the server sends about a meeting, and about one level of an outline. */
export type Connection = { id: number; kind: string; label: string; other: End };
export type MeetingAnswer = { meeting: { title: string; sub?: string; series_key: string | null }; suggestions: AgendaEvent[]; connections: Connection[] };
export type OutlineAnswer = { top: End; groups: { kind: string; label: string; count: number; rows: { end: End; connection?: number | null; inside: number; shown_above: boolean }[] }[] };
export type ToGetEntry = { connection: number; ticked: boolean; other: End };

export const END_ICON = { task: "radio_button_unchecked", thing: "inventory_2", meeting: "event", medicine: "medication" };

export type Choice = { id: string; text: string; kind: string; help: string; back?: boolean };
const way = (id: string, text: string, kind: string, help: string, back = false): Choice => ({ id, text, kind, help, back });

const CONNECTED = way("connected", "Connected", "connected", "They belong together, nothing more.");
const GET_ON = way("get_on", "Get on", "get", "Put it on a trip's list to get: choose the trip, or make a new one.", true);
const WHERE = way("where", "Where", "where", "Where it happens.");
const NEEDED_FOR = way("needed_for", "Needed for", "dependency", "A task that waits on it.", true);

export const CHOICES: Record<EndKind, Choice[]> = {
  task: [
    CONNECTED,
    way("subtasks", "Add a subtask", "subtask", "It's part of this one.", true),
    way("parent", "Part of", "subtask", "This is part of a bigger task."),
    way("dependency", "Waiting on", "dependency", "This waits until that's done: until the task is done, until you have the thing, or until you say so after the meeting."),
    way("get", "To get", "get", "Add it to this task's list to get."),
    GET_ON, WHERE,
    way("leads_to", "Leads to", "leads_to", "It builds up to that. Leading to a meeting plans it before the day."),
  ],
  thing: [
    CONNECTED, GET_ON,
    way("here", "Here", "where", "A task that happens here.", true),
    NEEDED_FOR,
    way("connects_via", "Connects via", "connects_via", "It connects through that (a bulb through a hub)."),
    way("member_of", "Member of", "member_of", "Part of a group."),
    way("lent_to", "Lent to", "lent_to", "Lent to someone."),
  ],
  medicine: [CONNECTED, GET_ON, NEEDED_FOR],
  meeting: [CONNECTED, WHERE, way("led_by", "Led to by", "leads_to", "A task that builds up to it.", true), NEEDED_FOR],
};

/** What a search finds: things that exist, and ones that could be made with that name. */
export type Found = { results: End[]; create: { new: EndKind; title: string }[] };

export function findEnds(from: End, search: string): Promise<Found> {
  return api("GET", `api/connect/search?from=${from.kind}:${from.id}&q=${encodeURIComponent(search)}`);
}

export function connect(from: End, choice: Choice, other: Pick<End, "kind" | "id"> | { new: EndKind; title: string }, title: string): Promise<any> {
  const me = { kind: from.kind, id: from.id };
  return act("POST", "api/connections", { kind: choice.kind, ...(choice.back ? { a: other, b: me } : { a: me, b: other }) }, `${choice.text}: ${title}`);
}
export function disconnect(id: number): Promise<any> { return act("DELETE", `api/connections/${id}`, undefined, "Connection removed"); }

/** The ways two tasks held together can be connected, in words. */
export function pairChoices(item: Item, other: Item): { icon: string; text: string; run: () => Promise<any> }[] {
  const link = (kind: string, a: Item, b: Item, said: string) => () => act("POST", "api/links", { kind, item: a.id, target: b.id }, said);
  const say = (icon: string, kind: string, a: Item, b: Item, text: string) => ({ icon, text, run: link(kind, a, b, text) });
  return [
    say("account_tree", "subtask", item, other, `${item.title} is a subtask of ${other.title}`),
    say("account_tree", "subtask", other, item, `${other.title} is a subtask of ${item.title}`),
    say("hourglass_top", "dependency", item, other, `${item.title} depends on ${other.title}`),
    say("arrow_forward", "leads_to", item, other, `${item.title} leads to ${other.title}`),
    { icon: "link", text: "Link them", run: link("linked", item, other, `Linked ${item.title} and ${other.title}`) },
  ];
}
