/* water (state)
   For: today's water from the Wellbeing Tracker, and adding a glass.
   Remember: adding one answers a water reminder that's waiting, the same as its +1 button on your phone. */
import { full } from "./access";
import { useEffect, useSyncExternalStore } from "react";
import { api } from "./api";
import { toast } from "./toast";

export type Water = { today: number; goal: number; step: number; unit: string };
const FRESH_FOR = 120_000;

let water: Water | null = null;
let asked = -Infinity;
const listeners = new Set<() => void>();

function set(fresh: Partial<Water> | null): void {
  water = fresh && { today: fresh.today ?? 0, goal: fresh.goal || 8, step: fresh.step || 1, unit: fresh.unit ?? "" };
  for (const draw of listeners) draw();
}

export function getWater(): Water | null { return water; }
/** Ask how much there's been, unless that was asked in the last two minutes. */
export async function loadWater(force = false): Promise<void> {
  if (!full()) return;  // Wellbeing is health information: only for Everything accounts
  if (!force && Date.now() - asked < FRESH_FOR) return;
  asked = Date.now();
  try { set((await api("GET", "api/wellbeing/water")).water); } catch { /* the Wellbeing Tracker isn't there */ }
}
export async function addWater(): Promise<void> {
  const step = water?.step ?? 1;
  try {
    const { water: fresh } = await api("POST", "api/wellbeing/water", { amount: step });
    if (fresh) set(fresh); else if (water) set({ ...water, today: water.today + step });
    if (water) toast(`Water logged: ${water.today} of ${water.goal} ${water.unit}`);
  } catch (err) { toast((err as Error).message, { error: true }); }
}

export function useWater(): Water | null {
  useEffect(() => { void loadWater(); });
  return useSyncExternalStore((draw) => { listeners.add(draw); return () => { listeners.delete(draw); }; }, getWater);
}
