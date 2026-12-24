/* tools (tool)
   For: the row of tools: look, move and add.
   Remember: only one is on at a time. */
import { $ } from "../../world/page";
import { canvas } from "../../world/renderer";
import { EDIT } from "../../world/view";
import { drawInspector } from "./inspector";
import { chooseModel } from "./show";

const MOVE_HINTS: Record<string, string> = { look: "Tap anything in the valley or the list to see it and leave notes on it.",
  move: "Drag anything in the valley to move it; once it's picked, dragging anywhere moves it. R turns it, E raises it and Q lowers it (Shift for finer steps). Roads and your builds move in Build.",
  add: "Pick a kind of building, then tap the map where it goes." };
export function syncTools() {
  EDIT.tool = EDIT.tool || "look"; EDIT.moving = EDIT.tool === "move"; EDIT.adding = EDIT.tool === "add";
  document.querySelectorAll<HTMLElement>("#edTools [data-tool]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tool === EDIT.tool)));
  $("#edHint").textContent = MOVE_HINTS[EDIT.tool]; canvas.classList.toggle("moving", EDIT.moving);
}
export function setTool(t: string) { EDIT.tool = t; if (t === "add") EDIT.addKind = null; syncTools(); if (matchMedia("(max-width:899px)").matches) $("#editor").scrollTop = 0; drawInspector(); }
export function startTools() {
  document.querySelectorAll<HTMLElement>("#edTools [data-tool]").forEach((b) => (b.onclick = () => setTool(b.dataset.tool!)));  syncTools();
  $("#edInsp").addEventListener("click", (e: any) => { if (!e.target.closest("#edBack")) return;
    if (EDIT.adding) setTool("look"); const was = EDIT.sel; chooseModel(null, false); drawInspector();
    const row = was && document.querySelector(`#edTree [data-item="${CSS.escape(was.item || "")}"]`); if (row) { row.scrollIntoView({ block: "center" }); row.focus(); } });
}
EDIT.setTool = setTool;
