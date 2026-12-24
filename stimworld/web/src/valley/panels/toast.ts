/* toast (panel)
   For: the short message at the bottom, with an undo.
   Remember: only one shows at a time. */
import { $, esc } from "../world/page";

let toastTimer: any;
export function toast(text: string, onUndo?: (() => void) | null, label = "Undo") {
  const el = $("#toast");
  el.innerHTML = `<span>${esc(text)}</span>${onUndo ? `<button type="button">${esc(label)}</button>` : ""}`;
  el.classList.add("on");
  if (onUndo) el.querySelector("button").onclick = () => { onUndo(); el.classList.remove("on"); };
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("on"), 6000);
}
