/* tasks (state)
   For: what a task's own buttons do: finish it, bring it back, put it on today, or open where it came from.
   Remember: opening a task's sheet isn't here, because that's part of the screen. */
import { act } from "./api";
import { todayIso, addDays } from "./dates";
import { safeHref } from "./links";
import { S } from "./store";
import { toast } from "./toast";
import type { Dict, Item } from "./types";

/** Finish a task. When it was the last subtask, offer to finish the bigger task too. */
export async function completeTask(item: Pick<Item, "id" | "title"> & Partial<Pick<Item, "connections">>): Promise<void> {
  const complete = (i: Pick<Item, "id" | "title">) => act("POST", `api/items/${i.id}/complete`, undefined, `Completed ${i.title}`);
  await complete(item);
  const up = item.connections?.find((c) => c.kind === "parent");
  const parent = up && S.items.find((i) => i.id === up.other);
  const all = parent?.subtask_progress;
  if (parent?.status === "open" && all && all.done === all.total) {
    toast(`That was the last subtask of ${parent.title}`, { action: ["Complete it", () => complete(parent)] });
  }
}
export function restoreTask(item: Pick<Item, "id" | "title">): Promise<void> { return act("POST", `api/items/${item.id}/reopen`, undefined, `Restored ${item.title}`); }
export function addToToday(item: Item): Promise<void> { return act("PATCH", `api/items/${item.id}`, { planned_day: todayIso() }, `Added ${item.title} to today`); }
/** Move a task on Today to tomorrow, at the same time of day, and out of today's focus. */
export function moveToTomorrow(item: Item): Promise<void> {
  return act("PATCH", `api/items/${item.id}`, { planned_day: addDays(todayIso(), 1), ...(item.focus ? { focus: false } : {}) }, `Moved ${item.title} to tomorrow`);
}
/** Close a task another Home Assistant app sent. */
export function closeTask(item: Item): Promise<void> { return act("POST", `api/items/${item.id}/delete`, undefined, `Closed ${item.title}`); }

const OPEN_IN: Dict<string> = { asana: "Asana", gmail: "Gmail", outlook: "Outlook", ha_todo: "Home Assistant" };
export type Original = { href: string; label: string; target: "_top" | "_blank" };

/** Where a task came from. Stimworld runs inside Home Assistant, so its own pages open in the same window. */
export function originalLink(item: Item): Original | null {
  const { link, link_app: app } = item;
  if (link?.startsWith("/") && app) return safeHref(link) ? { href: link, label: `Open in ${app}`, target: "_top" } : null;
  if (link && /^https?:\/\//i.test(link)) {
    return { href: link, label: OPEN_IN[item.source] ? `Open in ${OPEN_IN[item.source]}` : "Open the link", target: "_blank" };
  }
  if (item.source === "ha_todo" && item.todo_entity) {
    return { href: `/todo?entity_id=${encodeURIComponent(item.todo_entity)}`, label: "Open the list in Home Assistant", target: "_top" };
  }
  return null;
}
