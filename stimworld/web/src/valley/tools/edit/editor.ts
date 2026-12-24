/* editor (tool)
   For: opening and closing Edit.
   Remember: closing puts everything back as it was, apart from what you moved. */
import { $ } from "../../world/page";
import type { Choice } from "../../world/types";
import { EDIT, fly, goal, HOME } from "../../world/view";
import { yard } from "../../organisms/yard";
import { select } from "../../panels/card";
import { toast } from "../../panels/toast";
import { exitBuild } from "../build/build";
import { PLAN } from "../build/city";
import { setHour } from "./hour";
import { byId, fillCatalogue } from "./models";
import { notesText } from "./notes";
import { drawOutliner } from "./outliner";
import { chooseModel, setViewMode } from "./show";
import { syncTools } from "./tools";

export function startEditor() {
  $("#edHour").addEventListener("input", (e: any) => setHour(+e.target.value));
  document.querySelectorAll<HTMLElement>("#edBar [data-mode]").forEach((b) => (b.onclick = () => setViewMode(b.dataset.mode!)));
  $("#edSpin").onclick = () => { EDIT.spin = !EDIT.spin; $("#edSpin").setAttribute("aria-pressed", String(EDIT.spin)); };
  $("#edSearch").addEventListener("input", drawOutliner);
  $("#edCopy").onclick = async () => { const txt = notesText(); if (!txt) { toast("No notes yet: pick something and add a verdict or a note"); return; } try { await navigator.clipboard.writeText(txt); toast("Notes copied"); } catch (e: any) { toast("Couldn't reach the clipboard"); } };
}
  
  function openEditor(sel?: Choice | null) {
    if (EDIT.on) return; if (PLAN.on) exitBuild(); EDIT.on = true; select(null); document.body.classList.add("editing"); yard.visible = true;
    fillCatalogue(); let h0 = 13; try { const v = parseFloat(localStorage.getItem("landfall-edit-hour")!); if (v >= 0 && v <= 24) h0 = v; } catch (e) {} setHour(EDIT.hour ?? h0);
    let s = sel; if (!s) try { s = JSON.parse(localStorage.getItem("landfall-edit-sel") || "null"); } catch (e) {}
    if (s && s.item && !byId[s.item]) s = null;
    chooseModel(s || { type: "land" });
    $("#edDone").focus();
  }
export function closeEditor() {
  if (!EDIT.on) return; EDIT.tool = "look"; syncTools(); chooseModel(null, false); EDIT.on = false; document.body.classList.remove("editing"); yard.visible = false; EDIT.spin = false; $("#edSpin").setAttribute("aria-pressed", "false");
  $("#timeSel").dispatchEvent(new Event("change")); fly(HOME); goal.pitch = Math.max(0.22, goal.pitch);
  try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
  $("#setBtn").focus();
}
export function startEditButton() {
  $("#editBtn").onclick = () => openEditor();
  $("#edDone").onclick = closeEditor;
}
export function openFromAddress() {
  if (/^#edit/.test(location.hash)) { const rest = decodeURIComponent(location.hash.slice(6)); setTimeout(() => openEditor(rest ? (rest.startsWith("type:") ? (([t, g]) => (g ? { type: t, group: g } : { type: t }))(rest.slice(5).split("|")) : { item: rest }) : null), 0); }
}
