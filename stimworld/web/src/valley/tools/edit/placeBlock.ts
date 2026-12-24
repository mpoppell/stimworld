/* placeBlock (tool)
   For: the inspector's buttons for moving a building, swapping it, or adding one.
   Remember: they change the layout file's LAY. */
import { $, esc } from "../../world/page";
import { camera, canvas, scene } from "../../world/renderer";
import type { Asset } from "../../world/types";
import { EDIT } from "../../world/view";
import { ground } from "../../land/ground";
import { BUILD, SITE_KINDS } from "../../organisms/homes/kinds";
import { toast } from "../../panels/toast";
import { drawInspector } from "./inspector";
import { ADDED, LAY, makeAdded, nextAdd, ORIG, placeBuilding, saveLayout, setNextAdd } from "./layout";
import { fillCatalogue } from "./models";
import { chooseModel, frameChosen, showChosen } from "./show";
import { setTool, syncTools } from "./tools";
import { mouse, ray } from "../pick";

export function placeBlock(a: Asset | null) {
  if (!a || !a.bkey || a.yard) return "";
  const m = LAY.moves[a.bkey], moved = m && (m.dx || m.dz || m.a || m.dy), lift = (m && m.dy) || 0, sw = LAY.swaps[a.bkey] || "";
  const kinds = SITE_KINDS.map((k) => `<option value="${k}"${(a.added ? a.added.kind : sw) === k ? " selected" : ""}>${esc(BUILD[k][0])}</option>`).join("");
  return `<div class="vlabel">Place it</div>
    <div class="acts"><button class="btn${EDIT.moving ? " main" : ""}" type="button" id="edMove" aria-pressed="${!!EDIT.moving}">Move</button><button class="btn" type="button" data-turn="-1">Turn left</button><button class="btn" type="button" data-turn="1">Turn right</button></div>
    <div class="acts lift" role="group" aria-label="Height"><button class="btn" type="button" data-lift="-5" title="Lower it (Q; Shift for 1)">Lower</button><span class="liftV" aria-live="polite">${lift > 0 ? "+" : ""}${lift} above the ground</span><button class="btn" type="button" data-lift="5" title="Raise it (E; Shift for 1)">Raise</button></div>
    ${moved ? `<div class="acts"><button class="btn" type="button" id="edReset">Put it back</button></div>` : ""}
    ${EDIT.moving ? `<p style="margin-top:6px">Drag it on the map to move it. Switch to Look to orbit the view again.</p>` : ""}
    ${a.added ? `<label class="vlabel" style="display:block">Building <select id="edSwap" class="edSel">${kinds}</select></label><div class="acts"><button class="btn" type="button" id="edRemove">Remove it</button></div>`
      : a.swap ? `<label class="vlabel" style="display:block">Replace with <select id="edSwap" class="edSel"><option value="">Keep the original</option>${kinds}<option value="none"${sw === "none" ? " selected" : ""}>Nothing: clear the lot</option></select></label>` : ""}`;
}
export function wirePlace(a: any) {
  if (!a || !a.bkey || a.yard) return;
  const mv = $("#edMove"); if (mv) mv.onclick = () => setTool(EDIT.moving ? "look" : "move");
  document.querySelectorAll<HTMLElement>("#edInsp [data-turn]").forEach((b) => (b.onclick = () => EDIT.turn(+b.dataset.turn!)));
  document.querySelectorAll<HTMLElement>("#edInsp [data-lift]").forEach((b) => (b.onclick = (ev) => EDIT.lift(+b.dataset.lift! / (ev.shiftKey ? 5 : 1))));
  const rs = $("#edReset"); if (rs) rs.onclick = () => { delete LAY.moves[a.bkey]; placeBuilding(a.bkey); saveLayout(); showChosen(); frameChosen(); drawInspector(); };
  const sw = $("#edSwap"); if (sw) sw.onchange = () => {
    if (a.added) { const en = a.added; en.kind = sw.value; scene.remove(ADDED.get(en.id)); ORIG.delete(a.bkey); makeAdded(en); }
    else if (sw.value) LAY.swaps[a.bkey] = sw.value; else delete LAY.swaps[a.bkey];
    saveLayout(); const id = a.id; fillCatalogue(); placeBuilding(a.bkey); chooseModel({ item: id }, false); };
  const rm = $("#edRemove"); if (rm) rm.onclick = () => { const en = a.added; LAY.added = LAY.added.filter((x) => x !== en); delete LAY.moves[a.bkey]; scene.remove(ADDED.get(en.id)); ADDED.delete(en.id); ORIG.delete(a.bkey);
    saveLayout(); fillCatalogue(); chooseModel({ type: "homes" }, false); toast("Removed"); };
}
// adding: pick a kind, then tap the map where it goes
export function addBlock() {
  return `<button class="back" id="edBack" type="button"><span aria-hidden="true">←</span> All models</button><div class="kind">Add a building</div><h3>${EDIT.addKind ? "Tap the map where it goes" : "What kind?"}</h3>
    <div class="acts">${SITE_KINDS.map((k) => `<button class="btn${EDIT.addKind === k ? " main" : ""}" type="button" data-add="${k}" aria-pressed="${EDIT.addKind === k}">${esc(BUILD[k][0])}</button>`).join("")}</div>
    <div class="acts"><button class="btn" type="button" id="edAddCancel">Cancel</button></div>`;
}
export function wireAdd() {
  document.querySelectorAll<HTMLElement>("#edInsp [data-add]").forEach((b) => (b.onclick = () => { EDIT.addKind = b.dataset.add!; drawInspector(); }));
  $("#edAddCancel").onclick = () => setTool("look");
}
export function dropNew(e: PointerEvent) {
  const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, camera);
  const h = ray.intersectObject(ground, false)[0]; if (!h) { toast("Tap on the ground"); return; }
  const en = { id: setNextAdd(nextAdd + 1) - 1, kind: EDIT.addKind, x: Math.round(h.point.x), z: Math.round(h.point.z) };
  LAY.added.push(en); makeAdded(en); saveLayout();
  EDIT.addKind = null; EDIT.tool = "move"; syncTools(); fillCatalogue(); EDIT.open.add("homes"); EDIT.scrollTo = true; chooseModel({ item: "add:" + en.id }, false); toast(BUILD[en.kind][0] + " added");
}
