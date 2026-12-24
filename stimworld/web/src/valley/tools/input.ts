/* input (tool)
   For: moving about with a mouse, a finger or the keys.
   Remember: Edit and Build get the first chance at every press. */
import { $ } from "../world/page";
import { canvas } from "../world/renderer";
import { EDIT, fly, goal, HOME, lowPitch, pan, zoomTo } from "../world/view";
import { select } from "../panels/card";
import { hover, pick } from "./pick";

export function startInput() {
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "Colony view. Arrow keys turn and tilt, plus and minus zoom.");
  canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, b: e.button }); dragged = 0; if (pointers.size === 2) pinch0 = pinchDist(); canvas.classList.add("drag");
    if (EDIT.on && EDIT.grab) { if (pointers.size === 1 && e.button === 0 && !e.shiftKey) EDIT.grab(e); else if (EDIT.drag) EDIT.drop(); } });
  canvas.addEventListener("pointermove", (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) { hover(e); return; }
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY; dragged += Math.abs(dx) + Math.abs(dy);
    if (EDIT.drag) { EDIT.dragTo(e); return; }
    if (pointers.size === 2) { const n = pinchDist(); if (pinch0) zoomTo(goal.dist * (pinch0 / n)); pinch0 = n; return; }
    if (p.b === 2 || e.shiftKey) pan(dx, dy);
    else { goal.yaw -= dx * 0.005; goal.pitch = Math.min(1.45, Math.max(lowPitch(), goal.pitch + dy * 0.004)); }
  });
  canvas.addEventListener("pointerup", end);  canvas.addEventListener("pointercancel", (e) => { pointers.delete(e.pointerId); canvas.classList.remove("drag"); });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => { e.preventDefault(); zoomTo(goal.dist * (1 + Math.sign(e.deltaY) * 0.1)); }, { passive: false });
  canvas.addEventListener("keydown", (e) => {
    const k = e.key;
    if (EDIT.cityOn && EDIT.cityKey(k, e.shiftKey)) return;
    if (k === "ArrowLeft") goal.yaw += 0.12; else if (k === "ArrowRight") goal.yaw -= 0.12;
    else if (k === "ArrowUp") goal.pitch = Math.min(1.3, goal.pitch + 0.08); else if (k === "ArrowDown") goal.pitch = Math.max(lowPitch(), goal.pitch - 0.08);
    else if ((k === "f" || k === "F") && EDIT.on) EDIT.frame();
    else if (k === "Escape" && EDIT.on) EDIT.escape();
    else if ((k === "r" || k === "R") && EDIT.on && EDIT.moving) EDIT.turn(e.shiftKey ? -1 : 1);
    else if ((k === "e" || k === "E" || k === "q" || k === "Q") && EDIT.on && EDIT.moving) EDIT.lift((k.toLowerCase() === "e" ? 1 : -1) * (e.shiftKey ? 1 : 5));
    else if (k === "+" || k === "=") zoomTo(goal.dist * 0.85); else if (k === "-") zoomTo(goal.dist * 1.15);
    else return;
    e.preventDefault();
  });
  $("#zin").onclick = () => (zoomTo(goal.dist * 0.8));
  $("#zout").onclick = () => (zoomTo(goal.dist * 1.25));
  $("#spin").onclick = () => (goal.yaw -= Math.PI / 4);
  $("#home").onclick = () => { fly(HOME); select(null); };
}
const pointers = new Map();
let dragged = 0, pinch0 = 0;
const end = (e: PointerEvent) => { if (EDIT.drag) { EDIT.drop(); if (dragged >= 6) { pointers.delete(e.pointerId); canvas.classList.remove("drag"); return; } } const p = pointers.get(e.pointerId); pointers.delete(e.pointerId); pinch0 = 0; if (!pointers.size) canvas.classList.remove("drag"); if (p && dragged < 6) pick(e); };
function pinchDist() { const [a, b] = [...pointers.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }
