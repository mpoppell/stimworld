/* inbox (state)
   For: the new-work inbox: the tasks that arrived from outside and aren't decided yet, oldest first, and the choices for each.
   Remember: planning a task takes it out on the server; Someday and opening a task send "seen"; Later hides it until tomorrow. Only Everything accounts have it. */
import { full } from "./access";
import { act } from "./api";
import { mondayOf, todayIso } from "./dates";
import { visibleItems } from "./filters";
import { S } from "./store";
import type { Item } from "./types";

export type Choice = "today" | "week" | "day" | "someday" | "later" | "not-mine";

/** What's new now: in the inbox, open, and not put off until a later day. */
export function inboxTasks(): Item[] {
  if (!S || !full()) return [];
  const today = todayIso();
  return visibleItems().filter((i) => i.status === "open" && i.inbox && (!i.inbox_after || i.inbox_after <= today))
    .sort((a, b) => (a.inbox! < b.inbox! ? -1 : a.inbox! > b.inbox! ? 1 : a.id - b.id));
}

const SAYS: Record<Choice, string> = { today: "Planned for today", week: "Planned for this week", day: "Planned", someday: "Kept for someday", later: "Back tomorrow", "not-mine": "Archived" };

/** Decide a task: plan it, keep it for someday, put it off until tomorrow, or archive it as not yours. */
export function decide(item: Item, choice: Choice, day?: string): Promise<unknown> {
  const at = `api/items/${item.id}`, say = `${SAYS[choice]}: ${item.title}`;
  if (choice === "today") return act("PATCH", at, { planned_day: todayIso() }, say);
  if (choice === "week") return act("PATCH", at, { planned_week: mondayOf(todayIso()) }, say);
  if (choice === "day") return act("PATCH", at, { planned_day: day }, say);
  if (choice === "someday") return act("POST", `${at}/inbox`, { seen: true }, say);
  if (choice === "later") return act("POST", `${at}/inbox`, { later: true }, say);
  return act("POST", `${at}/archive`, undefined, say);
}

/** Opening a task that's in the inbox counts as seeing it. */
export function seen(item: Item | undefined): void {
  if (item?.inbox && full()) void act("POST", `api/items/${item.id}/inbox`, { seen: true });
}
