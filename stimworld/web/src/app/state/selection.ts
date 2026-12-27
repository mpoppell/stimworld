/* selection (state)
   For: picking several tasks to change together: Ctrl/⌘-click or a held finger picks one, Shift-click picks a run, the Table's boxes pick rows, and one change goes to them all.
   Remember: picking isn't opening: the open task is ui.openId; the picked ones are ui.picked, in the order they were picked. A change to them all is one undo. */
import { act } from "./api";
import { changed, ui } from "./store";
import type { Dict } from "./types";

export const picked = (): number[] => ui.picked ?? [];
export const isPicked = (id: number) => picked().includes(id);

/** Pick or unpick a task; with `shift`, pick the run from the last one picked to this one in `order` (the list as shown). */
export function pick(id: number, { shift = false }: { shift?: boolean }, order: number[] = []): void {
  const now = picked(), anchor: number | undefined = ui.pickAnchor;
  if (shift && anchor !== undefined && order.includes(anchor) && order.includes(id)) {
    const [a, b] = [order.indexOf(anchor), order.indexOf(id)].sort((x, y) => x - y);
    ui.picked = [...new Set([...now, ...order.slice(a, b + 1)])];
  } else {
    ui.picked = now.includes(id) ? now.filter((p) => p !== id) : [...now, id];
  }
  ui.pickAnchor = id;
  if (shift) globalThis.getSelection?.()?.removeAllRanges();  // a Shift-click picks tasks, not their words
  changed();
}

/** Pick all of these, or unpick them all when they all are. */
export function pickAll(ids: number[]): void {
  const now = picked(), all = ids.length > 0 && ids.every((id) => now.includes(id));
  ui.picked = all ? now.filter((id) => !ids.includes(id)) : [...new Set([...now, ...ids])];
  changed();
}

export function clearPicks(): void {
  if (!picked().length) return;
  ui.picked = [];
  ui.pickAnchor = undefined;
  changed();
}

const SAYS: Dict<string> = { planned_day: "Planned", planned_week: "Planned", unplan: "Unplanned", streams: "Moved", importance: "Changed",
  focus: "Changed focus on", complete: "Completed", archive: "Archived" };

/** One change to these tasks (the picked ones unless given), then picking ends. */
export async function changeMany(change: Dict<unknown>, ids: number[] = picked()): Promise<void> {
  if (!ids.length) return;
  const n = ids.length, what = Object.keys(change)[0];
  await act("POST", "api/items/bulk", { ids, change }, `${SAYS[what] ?? "Changed"} ${n} task${n === 1 ? "" : "s"}`);
  ui.picked = [];
  ui.pickAnchor = undefined;
  changed();
}
