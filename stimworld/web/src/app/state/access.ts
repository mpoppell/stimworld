/* access (state)
   For: what this account may do in Stimworld: its level, the pages it gets, and which tasks it may change.
   Remember: the server refuses anything this hides, so hiding here is only to keep the screen tidy, never for privacy. */
import { S } from "./store";
import type { Item, Level } from "./types";

export const LEVELS: [Level, string][] = [["everything", "Everything"], ["assigned", "Assigned"], ["nothing", "Nothing"]];
const ASSIGNED_PAGES = ["today", "week", "month", "blueprint"];  // the Blueprint only to look at: the things its tasks touch

/** This account's level. An older server sends no viewer: then it's Everything, as before. */
export function level(): Level {
  return S?.viewer?.level ?? "everything";
}

export const full = () => level() === "everything";

/** The page to show for the one asked for: an Assigned account gets Today instead of a page it can't use. */
export function pageFor(view: string): string {
  return full() || ASSIGNED_PAGES.includes(view) ? view : "today";
}

/** Whether this account may complete, plan and mark the task: Everything accounts any, Assigned ones only theirs. */
export function canChange(item: Item): boolean {
  return full() || Boolean(S?.viewer?.user_id && item.assigned?.includes(S.viewer.user_id));
}

export function accountName(userId: string): string {
  return S?.accounts?.find((a) => a.user_id === userId)?.name || userId;
}
