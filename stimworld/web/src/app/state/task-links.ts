/* task-links (state)
   For: a task's connections to other tasks, in the groups its sheet shows, with other people's Asana tasks among them.
   Remember: connections to things and meetings come from the outline, not from here. */
import { act, ask } from "./api";
import { dueText } from "./dates";
import type { Item, Link } from "./types";

/** Someone else's task in Asana that this one waits for, or that waits for this one. */
export type AsanaTask = {
  gid: string; name: string; link: string; here?: unknown; completed?: boolean; unavailable?: boolean; assignee?: string | null; due?: string | null;
  status?: string | null; project?: string | null; parent?: string | null; modified_at?: string | null; notes?: { name: string; text: string }[];
};
export type LinkGroup = { kind: string; name: string; icon: string; links: Link[]; theirs: AsanaTask[] };

const GROUPS: [kind: string, name: string, icon: string][] = [
  ["subtask", "Subtasks", "account_tree"], ["parent", "Subtask of", "account_tree"],
  ["depends_on", "Depends on", "hourglass_top"], ["blocks", "Needed before", "hourglass_top"],
  ["leads_to", "Leads to", "arrow_forward"], ["led_by", "Leading up to it", "arrow_forward"], ["linked", "Linked", "link"],
];

export function linkGroups(item: Item): LinkGroup[] {
  const notHere = (list: unknown[] | undefined) => ((list ?? []) as AsanaTask[]).filter((t) => !t.here);
  const theirs: Record<string, AsanaTask[]> = { depends_on: notHere(item.source_depends_on), blocks: notHere(item.source_needed_for) };
  return GROUPS.map(([kind, name, icon]) => ({ kind, name, icon, links: (item.connections ?? []).filter((c) => c.kind === kind), theirs: theirs[kind] ?? [] }))
    .filter((g) => g.links.length || g.theirs.length);
}

/** Someone else's task in a line: who has it, when it's due, where it's at. */
export function asanaLine(t: AsanaTask): string {
  if (t.unavailable) return "Not shared with you in Asana, or deleted";
  if (t.completed) return `Done${t.assignee ? `, by ${t.assignee}` : ""}`;
  return [t.assignee || "Not assigned", t.due && `due ${dueText(t.due)}`, t.status].filter(Boolean).join(", ");
}

/** Take a connection away. One that's in Asana too goes there as well, so that asks first. */
export function removeLink(link: Link): void {
  const inAsana = link.origin === "asana";
  const ask = link.kind === "subtask" || link.kind === "parent"
    ? "Take it out of its parent task in Asana too? It stays in Asana as a task of its own." : "Remove this dependency in Asana too?";
  if (inAsana && !confirm(ask)) return;
  act("DELETE", `api/links/${link.link}`, undefined, inAsana ? "Removed here and in Asana" : "Connection removed");
}

export async function addSubtask(item: Item, title: string): Promise<void> {
  const made = await ask("POST", "api/items", { title, streams: item.streams, primary_stream_id: item.primary_stream_id });
  await act("POST", "api/links", { kind: "subtask", item: made.item.id, target: item.id }, `Added ${title} as a subtask`);
}
