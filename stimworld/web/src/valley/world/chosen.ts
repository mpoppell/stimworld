/* chosen (world)
   For: what's chosen on this screen: the open place, the tab, the filter, the running shift and the time of day.
   Remember: nothing here is saved. */

export let selected: string | null = null;
export const setSelected = (v: string | null) => (selected = v);

/** The 25 minutes you've started on a task, and when they end. */
export let shift: { id: number; end: number } | null = null;
export const setShift = (v: { id: number; end: number } | null) => (shift = v);

export type Context = "home" | "work" | "both";
export let sideTab = "tasks", ctx: Context = "both";
export const setSideTab = (v: string) => (sideTab = v);
export const setCtxNow = (v: Context) => (ctx = v);
export const FOLD: Record<string, boolean> = { done: false, soon: false };

/** On a phone, today's list is a sheet at the bottom: whether it's open. */
export let sheet = false;
export const setSheet = (v: boolean) => (sheet = v);

/** The time of day picked in the settings: "now", or an hour such as "13". */
export let timeOfDay = "now";
export const setTimeOfDay = (v: string) => (timeOfDay = v);
