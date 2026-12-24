/* task-story (state)
   For: the sentences under More details: where a task came from, its time, and when it was added and finished.
   Remember: what a task's row says is in state/facts. */
import { ago, duration } from "./dates";
import { S } from "./store";
import type { Item } from "./types";

const when = (iso: string) => new Date(iso).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });

export function taskStory(item: Item): string[] {
  const lines: string[] = [];
  const logged = duration(item.seconds), today = duration(item.seconds_today);
  if (logged) lines.push(`Time logged: ${logged}${today ? `, ${today} today` : ""}`);
  if (item.source === "ha_todo") lines.push(`On the Home Assistant list ${item.todo_entity}${item.syncing ? ", sending changes" : ""}`);
  if (item.source === "asana") {
    const where = [item.source_projects?.length && `In ${item.source_projects.join(", ")}`, item.source_updated_at && `changed in Asana ${ago(item.source_updated_at)}`].filter(Boolean);
    lines.push(`${where.length ? `${where.join(", ")}. ` : ""}Completing it here completes it in Asana; deleting it only hides it here.`);
  }
  if (item.kind === "email") {
    lines.push(`Email from ${item.email_from || "someone"}${item.email_received ? `, ${when(item.email_received)}` : ""}`);
    if (item.source === "gmail") {
      lines.push(S.settings.email_done_archive ? "Completing it unstars and archives the email. Deleting it unstars it." : "Completing or deleting it unstars the email.");
    }
  }
  lines.push(`Added ${when(item.created_at)}`);
  if (item.completed_at) lines.push(`Completed ${when(item.completed_at)}${item.completed_by === "source" ? " in Home Assistant" : ""}`);
  return lines;
}

/** What an Asana task's own fields say, as names and values. */
export function asanaFields(item: Item): [name: string, value: string][] {
  if (item.source !== "asana") return [];
  const score = item.source_score_field && item.source_score != null ? { [item.source_score_field]: item.source_score } : {};
  return Object.entries({ ...score, ...(item.source_status && { Status: item.source_status }), ...item.source_fields }).map(([name, value]) => [name, String(value)]);
}
