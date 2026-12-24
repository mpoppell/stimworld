/* toast (world)
   For: the short message at the bottom, with an undo.
   Remember: only one shows at a time, for six seconds. Use toastLater() for news that can wait for an undo. */
import { changed } from "./changes";

export const TOAST: { on: boolean; text: string; label: string; undo: (() => void) | null } = { on: false, text: "", label: "Undo", undo: null };
let waiting: Parameters<typeof toast> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string, undo?: (() => void) | null, label = "Undo") {
  Object.assign(TOAST, { on: true, text, label, undo: undo || null }); changed();
  clearTimeout(timer); timer = setTimeout(hideToast, 6000);
}
/** News that nobody asked for: it waits its turn while there's an undo to press. */
export function toastLater(...message: Parameters<typeof toast>) {
  if (TOAST.on && TOAST.undo) waiting = message; else toast(...message);
}
export function hideToast() {
  const next = waiting; waiting = null; TOAST.on = false; changed();
  if (next) setTimeout(() => toastLater(...next), 500); // a gap, so a second press meant for Undo doesn't land on it
}
