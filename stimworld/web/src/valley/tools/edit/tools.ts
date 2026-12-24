/* tools (tool)
   For: the row of tools: look, move and add.
   Remember: only one is on at a time. */
import { flushSync } from "react-dom";
import { changed } from "../../world/changes";
import { canvas } from "../../world/renderer";
import { EDIT } from "../../world/view";
import { chooseModel } from "./show";

export const HINTS: Record<string, string> = { look: "Tap anything in the valley or the list to see it and leave notes on it.",
  move: "Drag anything in the valley to move it; once it's picked, dragging anywhere moves it. R turns it, E raises it and Q lowers it (Shift for finer steps). Roads and your builds move in Build.",
  add: "Pick a kind of building, then tap the map where it goes." };
export function syncTools() {
  EDIT.tool = EDIT.tool || "look"; EDIT.moving = EDIT.tool === "move"; EDIT.adding = EDIT.tool === "add";
  canvas.classList.toggle("moving", EDIT.moving); changed();
}
export function setTool(t: string) { EDIT.tool = t; if (t === "add") EDIT.addKind = null; syncTools(); }
/** Back from one model to the list of them all, where it was. */
export function backToList() {
  if (EDIT.adding) setTool("look"); const was = EDIT.sel; flushSync(() => chooseModel(null, false));
  const row = was && document.querySelector<HTMLElement>(`#edTree [data-item="${CSS.escape(was.item || "")}"]`); if (row) { row.scrollIntoView({ block: "center" }); row.focus(); }
}
EDIT.setTool = setTool;
