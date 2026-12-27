/* facts (state)
   For: the short facts under a task's title: how pressing it is, its day, where, its stream and what it's connected to.
   Remember: leave out what the list already says. A list for one day hides the day, and a stream's column hides the stream. */
import { eventWhen } from "./agenda";
import { ago, dayName, dueText, duration, minutes, todayIso, untouched } from "./dates";
import { estimateOf, minuteOf, timeLabel } from "./estimates";
import { streamById } from "./filters";
import { SOURCE_NAMES } from "./names";
import { thingPath, whereLabel } from "./things";
import { checklistText } from "./checklist";
import { repeatText } from "./repeat";
import type { Dict, Item, Link } from "./types";

export type Fact = {
  text: string;
  /** How it looks. Plain when left out. */
  kind?: "urgent" | "high" | "accent" | "score" | "strong" | "quiet" | "from" | "place" | "stream" | "connection";
  icon?: string;
  /** The colour of a stream's dot. */
  dot?: string;
  title?: string;
};
export type Hide = { day?: boolean; stream?: boolean; place?: boolean };

const VERBS: Dict<string> = {
  parent: "Subtask of", leads_to: "Leads to", led_by: "Comes after", blocks: "Needed before", depends_on: "Depended on", linked: "Linked to",
};
const ICONS: Dict<string> = { parent: "account_tree", leads_to: "arrow_forward", linked: "link" };
/** Which connection to say when none is urgent. */
const ORDER = ["leads_to", "parent", "blocks", "linked", "led_by", "depends_on"];

/** One line for all its connections: what holds it up, then its subtasks, then the event it leads to. */
function connection(item: Item): Fact | null {
  const all = item.connections ?? [];
  const theirs = (item.source_depends_on ?? []).filter((d) => !d.here && !d.completed && !d.unavailable);  // other people's Asana tasks
  if (!all.length && !theirs.length) return null;
  const open = item.status === "open";
  const of = (kind: string) => all.filter((c) => c.kind === kind);
  const blocker = of("depends_on").find((c) => c.status === "open");
  const progress = item.subtask_progress;
  const event = of("leads_to").filter((c): c is Link & { event: NonNullable<Link["event"]> } => Boolean(c.event && c.event.start.slice(0, 10) >= todayIso()))
    .sort((a, b) => (a.event.start < b.event.start ? -1 : 1))[0]?.event;

  let said: [text: string, icon: string, covers: number];
  if (blocker && open) said = [`Depends on ${blocker.title}`, "hourglass_top", 1];
  else if (theirs.length && open) said = [`Depends on ${theirs[0].name}${theirs[0].assignee ? ` (${theirs[0].assignee})` : ""}`, "hourglass_top", 1];
  else if (progress) said = [`${progress.done} of ${progress.total} subtasks`, "account_tree", of("subtask").length];
  else if (event) said = [`Leads to ${event.title}, ${eventWhen(event)}`, "event", 1];
  else if (open && of("depends_on").length) said = ["Ready to start", "task_alt", of("depends_on").length];
  else {
    const c = ORDER.map((kind) => of(kind)[0]).find(Boolean) ?? all[0];
    said = [`${VERBS[c.kind] ?? "Linked to"} ${c.event ? c.event.title : c.title}`, ICONS[c.kind] ?? "hourglass_top", 1];
  }
  const [text, icon, covers] = said;
  const more = all.length + theirs.length - covers;
  return { kind: "connection", icon, title: "Connections: open the task to see them all", text: more > 0 ? `${text}, ${more} more` : text };
}

export function taskFacts(item: Item, hide: Hide = {}): Fact[] {
  const facts: Fact[] = [];
  const say = (text: string, more: Omit<Fact, "text"> = {}) => facts.push({ text, ...more });
  const open = item.status === "open", today = item.planned_day === todayIso();
  const at = item.planned_time ? timeLabel(minuteOf(item.planned_time)) : "";

  if (item.source === "asana" && item.source_score != null) {
    say(Number(item.source_score).toLocaleString(), { kind: "score", title: item.source_score_field || "Score in Asana" });
  }
  if (item.kind === "email") {
    say(item.email_from ? `From ${item.email_from}` : SOURCE_NAMES[item.source], {
      kind: "from", icon: item.source === "gmail" ? "star_fill" : "flag_fill",
      title: item.email_received ? `Received ${new Date(item.email_received).toLocaleString()}` : "",
    });
  }
  if (item.importance === "critical") say("Critical", { kind: "urgent" });
  if (item.importance === "high") say("High", { kind: "high" });
  if (item.carried) say(`Carried over ×${item.carried}`, { kind: "accent" });
  else if (item.planned_day && open && !today && !hide.day) say([dayName(item.planned_day), at].filter(Boolean).join(" "));
  if (at && today && open) say(`${at}, ${minutes(estimateOf(item).m)}`, { kind: "accent" });
  if (item.overdue && item.due) say(`Due ${dueText(item.due)}`, { kind: "urgent" });
  else if (item.due && open) say(`Due ${dueText(item.due)}`);
  if (item.waiting && !item.connections?.some((c) => c.kind === "depends_on" && c.status === "open")) say("Waiting");
  if (item.ongoing) say("Ongoing");
  if (item.repeat && open) say(repeatText(item.repeat), { icon: "repeat", title: "Repeats" });
  if (item.checklist?.length) say(checklistText(item), { icon: "checklist", title: "Steps done" });
  if (!hide.place && whereLabel(item)) say(whereLabel(item), { kind: "place", icon: "location_on", title: thingPath(item.thing_id).join(" › ") });
  if (!hide.stream || item.streams.length > 1) {
    for (const stream of item.streams.map(streamById)) if (stream) say(stream.name, { kind: "stream", dot: stream.color });
  }
  if (duration(item.seconds)) say(duration(item.seconds), { title: "Time logged" });
  if (item.source === "ha_todo") {
    say(item.syncing ? "Sending to list…" : item.link_app ? `From ${item.link_app}` : "On HA list", { title: item.todo_entity ?? undefined });
  }
  if (item.source === "asana") {
    if (item.source_status) say(item.source_status, { kind: "strong", title: "Status in Asana" });
    for (const [name, value] of Object.entries(item.source_fields ?? {})) say(`${name} ${value}`, { title: name });
    const quiet = untouched(item.source_updated_at);
    if (quiet) say(quiet, { kind: "quiet", title: `Last changed in Asana ${ago(item.source_updated_at)}` });
  }
  if (item.kind === "email" && item.syncing) say(`Updating ${SOURCE_NAMES[item.source]}…`);
  const connected = connection(item);
  if (connected) facts.push(connected);
  return facts;
}
