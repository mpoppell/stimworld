/* timegrid (state)
   For: the sums of the hours grid on Day and Week: which time a point on it means, and how long a stretched block is.
   Remember: times are minutes since midnight and snap to 15 (plan.ts SNAP). A drop is kept inside the grid's hours.
   Whether hours or a list is shown is kept on this device. */
import { SNAP } from "./plan";
import { saved } from "./saved";
import { changed } from "./store";

/** The time at height y on a grid whose top is `top`, `height` tall, from `from` to `to` minutes. */
export function minuteAt(top: number, height: number, from: number, to: number, y: number): number {
  const raw = from + ((y - top) / Math.max(1, height)) * (to - from);
  const snapped = Math.floor(raw / SNAP) * SNAP;
  return Math.max(from, Math.min(to - SNAP, snapped));
}

/** A block's new length when its bottom edge is dragged to `pointer` minutes: at least 15, in 15s. */
export function stretchTo(start: number, pointer: number): number {
  return Math.max(SNAP, Math.round((pointer - start) / SNAP) * SNAP);
}

let hours: boolean | null = null;
/** Whether a day's schedule shows its hours (the grid) or a list. Kept on this device; a list at first, so Today's sections stay near the top. */
export const hoursShown = (): boolean => hours ?? saved.get("sw-hours", "0") === "1";
export function showHours(on: boolean): void {
  hours = on;
  saved.set("sw-hours", on ? "1" : "0");
  changed();
}

/** For marks at these minutes, in time order: which lane each takes, so ones closer than `gap` minutes step aside instead of covering each other. */
export function lanesFor(minutes: number[], gap: number): number[] {
  const last: number[] = [];
  return minutes.map((m) => {
    let lane = last.findIndex((at) => m - at >= gap);
    if (lane < 0) lane = last.length;
    last[lane] = m;
    return lane;
  });
}
