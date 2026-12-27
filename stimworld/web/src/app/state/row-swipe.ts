/* row-swipe (state)
   For: a finger on a task: swipe right to finish it (or bring it back), left to plan it, or hold still to pick it (to change several together; dragging is on the handle).
   Remember: a short swipe springs back. Up and down still scrolls the page. The coloured strip's looks are in styles/drag.css. */
import { openDialog } from "./dialogs";
import { isHeld } from "./drag";
import { pick } from "./selection";
import { completeTask, restoreTask } from "./tasks";
import type { Item } from "./types";

const FAR_ENOUGH = 0.33;  // of the row's width
const HOLD_MS = 450;
const SETTLE_MS = 180;

/** The strip behind the row, which says what letting go will do. */
function strip(row: HTMLElement, done: boolean): HTMLElement {
  const box = row.getBoundingClientRect(), back = document.createElement("div");
  back.dataset.swipe = "";
  back.setAttribute("aria-hidden", "true");
  Object.assign(back.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  const icon = (name: string) => `<svg viewBox="0 -960 960 960"><path d="${window.SW_ICONS[name]}"/></svg>`;
  back.innerHTML = `<span>${icon(done ? "undo" : "check")}${done ? "Restore" : "Complete"}</span><span>Plan${icon("schedule")}</span>`;
  document.body.append(back);
  return back;
}

export function touchRow(e: PointerEvent, row: HTMLElement, item: Item): void {
  if (isHeld() || (e.target as Element).closest("button, a, input, select, textarea")) return;
  const { clientX: x, clientY: y, pointerId } = e, width = row.getBoundingClientRect().width, done = item.status === "done";
  let back: HTMLElement | null = null, across = 0;

  const stop = () => {
    clearTimeout(hold);
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
  };
  const hold = setTimeout(() => {
    if (item.status !== "open") return;
    stop();
    pick(item.id, {});  // a held finger picks it; dragging is on the handle
    row.dataset.dragged = "1";  // so letting go doesn't open it too
    setTimeout(() => { delete row.dataset.dragged; }, 400);
    navigator.vibrate?.(12);
  }, HOLD_MS);
  const move = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    const dx = ev.clientX - x, dy = ev.clientY - y;
    if (!back) {
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dx) <= Math.abs(dy) * 1.3) { stop(); return; }  // they're scrolling
      clearTimeout(hold);
      back = strip(row, done);
      row.dataset.drag = "swiped";
    }
    across = done ? Math.max(0, dx) : dx;  // a finished task only swipes right, to bring it back
    row.style.transform = `translateX(${across}px)`;
    back.dataset.swipe = across > 0 ? "right" : across < 0 ? "left" : "";
    back.toggleAttribute("data-armed", Math.abs(across) > width * FAR_ENOUGH);
  };
  const settle = (to: number, then?: () => void) => {
    row.style.transition = `transform ${SETTLE_MS}ms var(--md-ease)`;
    row.style.transform = to ? `translateX(${to}px)` : "";
    setTimeout(() => {
      row.style.transition = "";
      back?.remove();
      delete row.dataset.drag;
      then?.();
    }, SETTLE_MS);
  };
  const up = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return;
    stop();
    if (!back) return;
    row.dataset.dragged = "1";  // so the click that follows doesn't open it
    setTimeout(() => { delete row.dataset.dragged; }, 60);
    if (ev.type !== "pointerup" || Math.abs(across) <= width * FAR_ENOUGH) settle(0);
    else if (across < 0) settle(0, () => openDialog("when", { item }));
    else settle(width, () => { (done ? restoreTask(item) : completeTask(item)).finally(() => { row.style.transform = ""; }); });
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}
