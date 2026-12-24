/* toast (world)
   For: the short message at the bottom, with an undo.
   Remember: only one shows at a time, for six seconds. */
import { changed } from "./changes";

export const TOAST: { on: boolean; text: string; label: string; undo: (() => void) | null } = { on: false, text: "", label: "Undo", undo: null };
let timer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string, undo?: (() => void) | null, label = "Undo") {
  Object.assign(TOAST, { on: true, text, label, undo: undo || null }); changed();
  clearTimeout(timer); timer = setTimeout(hideToast, 6000);
}
export function hideToast() { TOAST.on = false; changed(); }
