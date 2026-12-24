/* chosen (world)
   For: what's chosen on this screen: the open place, the tab, the filter and the running shift.
   Remember: nothing here is saved. */

export let selected: string | null = null;
export const setSelected = (v: string | null) => (selected = v);

export let shift: any = null, undo = null;
export const setShift = (v: any) => (shift = v);

export let sideTab = "tasks", ctx = "both";
export const setSideTab = (v: string) => (sideTab = v);
export const setCtxNow = (v: string) => (ctx = v);
 export const FOLD: Record<string, boolean> = { done: false, soon: false };
