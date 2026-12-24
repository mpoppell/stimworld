import { ui } from "../../app/state/store";
import { isPhone } from "../atoms/dom.js";
import { closePanel } from "./task-sheet.js";


/* On a phone the open task is a sheet from the bottom: half the screen to start, drag its top up
   for all of it, down to make it smaller or close it. Typing in it opens it fully. */
function sheetGestures(panel) {
  panel.addEventListener("focusin", (e) => {
    if (isPhone() && e.target.matches("input, textarea, select") && !ui.sheetFull) { ui.sheetFull = true; panel.classList.add("full"); }
  });
  panel.addEventListener("pointerdown", (e) => {
    if (!isPhone() || !e.target.closest(".head") || e.target.closest("button, a")) return;
    const y0 = e.clientY;
    const h0 = panel.getBoundingClientRect().height;
    panel.style.transition = "none";
    const move = (ev) => {
      const dy = ev.clientY - y0;
      panel.style.height = `${Math.max(120, Math.min(window.innerHeight, h0 - dy))}px`;
    };
    const up = (ev) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      panel.style.transition = "";
      panel.style.height = "";
      const dy = ev.clientY - y0;
      if (dy < -50) ui.sheetFull = true;
      else if (dy > 90 && ui.sheetFull && dy < h0 * 0.6) ui.sheetFull = false;
      else if (dy > 90) { closePanel(); return; }
      panel.classList.toggle("full", !!ui.sheetFull);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  });
}

export { sheetGestures };
