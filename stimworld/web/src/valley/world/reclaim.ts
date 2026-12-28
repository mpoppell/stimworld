/* reclaim (world)
   For: which ruins the colony has reclaimed, what reclaiming one costs in supplies, and asking for one to be reclaimed.
   Remember: Build saves the list with your town (RECLAIM.save), and its cost comes off your supplies like anything you build. */
import type { RuinSpot } from "./types";

export const RECLAIMED = new Set<string>(); // place keys, such as "ruin:12"
/** Supplies to clear the overgrowth and rebuild it: a farm 120, then 80 a floor. */
export const reclaimCost = (R: RuinSpot) => (R.farm ? 120 : 80 * Math.max(1, Math.min(3, R.floors || 1)));
export const isReclaimed = (R: RuinSpot | undefined | null) => !!R && !!R.key && RECLAIMED.has(R.key);
/** Set by Build when the valley starts: keeps the list with your town and works out your supplies again. */
export const RECLAIM: { save?: (keys: string[]) => void } = {};
export function setReclaimed(R: RuinSpot, on: boolean) {
  if (!R.key) return;
  if (on) RECLAIMED.add(R.key); else RECLAIMED.delete(R.key);
  RECLAIM.save?.([...RECLAIMED]);
}
