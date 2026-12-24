/* show (tool)
   For: showing one model on its own, or in its place, and framing it.
   Remember: what's hidden is remembered, so it can come back. */
import * as THREE from "three";
import { $ } from "../../world/page";
import { camera, renderer, scene } from "../../world/renderer";
import type { Asset, Choice, Model } from "../../world/types";
import { EDIT, fly, HOME } from "../../world/view";
import { looks } from "../../atoms/looks";
import { PAL } from "../../atoms/palette";
import { closeEditor } from "./editor";
import { drawInspector } from "./inspector";
import { ASSETS, byId } from "./models";
import { drawOutliner } from "./outliner";
import { ALWAYS_SHOWN, plinth } from "./state";
import { syncTools } from "./tools";

  
  const setShown = (o: Model, v: boolean) => { if (o.visible === v) return; if (!EDIT.hidden.has(o)) EDIT.hidden.set(o, o.visible); o.visible = v; };
export function hideOthers(node: Model) { for (const c of node.children) { if (EDIT.keep.has(c) || ALWAYS_SHOWN.has(c)) continue; if (EDIT.anc.has(c)) { setShown(c, true); hideOthers(c); } else setShown(c, false); } }
function showHidden() { EDIT.hidden.forEach((v: any, o: any) => (o.visible = v)); EDIT.hidden.clear(); }
const wholeBox = new THREE.Box3(), partBox = new THREE.Box3();
function boundsOf(items: Asset[]) { wholeBox.makeEmpty(); items.forEach((a: any) => a.objs.forEach((o: any) => { partBox.setFromObject(o); if (!partBox.isEmpty()) wholeBox.union(partBox); })); return wholeBox; }
export function frameChosen() {
  const items = EDIT.cur; if (!items.length) return;
  const one = items.length === 1 ? items[0] : null, T = EDIT.sel && EDIT.sel.type ? EDIT.sel.type : null;
  if (one && one.view) { fly(one.view()); return; }
  if (!one && T === "land") { fly({ target: HOME.target.clone(), yaw: HOME.yaw, pitch: HOME.pitch, dist: HOME.dist }); return; }
  const pick = !one && EDIT.sel && EDIT.sel.group ? items.filter((a: any) => !a.yard) : !one && items.some((a: any) => a.yard) && EDIT.mode === "alone" ? items : !one && items.some((a: any) => a.yard) ? items.filter((a: any) => a.yard) : items; // a whole type with showcase models frames the showcase row
  const b = boundsOf(pick); if (b.isEmpty()) return;
  const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), R = Math.max(s.x, s.z, s.y * 1.3) / 2;
  fly({ target: c.setY(b.min.y + s.y * 0.4), pitch: R > 1500 ? 0.55 : 0.3, dist: Math.max(40, (R / Math.sin((camera.fov * Math.PI) / 360)) * (R > 1500 ? 1.05 : 1.6)) });
}
export function showChosen() { // apply the current mode to the current pick
  showHidden(); EDIT.helpers.forEach((h: any) => scene.remove(h)); EDIT.helpers = []; plinth.visible = false;
  const items = EDIT.cur; EDIT.keep = null; EDIT.anc = new Set();
  if (!items.length) return;
  if (EDIT.mode === "alone") {
    EDIT.keep = new Set(items.flatMap((a: any) => a.objs)); EDIT.keep.forEach((o: any) => { for (let p = o.parent; p && p !== scene; p = p.parent) EDIT.anc.add(p); });
    hideOthers(scene);
    if (items.every((a: any) => a.plinth !== false)) { const b = boundsOf(items), s = b.getSize(new THREE.Vector3()), R = Math.max(s.x, s.z) / 2;
      if (!b.isEmpty() && R < 900) { const c = b.getCenter(new THREE.Vector3()); plinth.position.set(c.x, b.min.y + 0.6, c.z); plinth.scale.setScalar(Math.max(30, R * 1.35)); plinth.visible = true; } }
  } else if (items.length <= 60) {
    items.forEach((a: any) => { if (a.type === "land" || a.objs.length > 30) return; a.objs.forEach((o: any) => { const h = new THREE.BoxHelper(o, PAL.goldenrod); h.material.depthTest = false; h.renderOrder = 20; EDIT.helpers.push(h); scene.add(h); }); });
  }
  renderer.shadowMap.needsUpdate = true;
}
export function chooseModel(sel: Choice | null, doFrame = true) {
  EDIT.cur.forEach((a: any) => a.leave && a.leave()); EDIT.restore.splice(0).forEach((f: any) => f());
  EDIT.sel = sel; if (EDIT.tool === "add") { EDIT.tool = "look"; syncTools(); }
  EDIT.cur = !sel ? [] : sel.item ? [byId[sel.item]].filter(Boolean) : ASSETS.filter((a) => a.type === sel.type && (!sel.group || a.group === sel.group));
  if (sel && sel.group) EDIT.open.add(sel.type + "|" + sel.group);
  if (sel && sel.item && byId[sel.item] && byId[sel.item].group) EDIT.open.add(byId[sel.item].type + "|" + byId[sel.item].group);
  if (sel && sel.item && byId[sel.item]) EDIT.open.add(byId[sel.item].type);
  EDIT.cur.forEach((a: any) => a.enter && a.enter());
  showChosen(); if (doFrame) frameChosen(); drawOutliner();
  if (matchMedia("(max-width:899px)").matches) $("#editor").scrollTop = 0; // on phones the sheet scrolls as one: show what was picked
  try { localStorage.setItem("landfall-edit-sel", JSON.stringify(sel)); } catch (e) {}
  try { history.replaceState(null, "", "#edit" + (sel ? "/" + (sel.item || "type:" + sel.type + (sel.group ? "|" + sel.group : "")) : "")); } catch (e) {}
}
export function setViewMode(m: string) { EDIT.mode = m; document.querySelectorAll<HTMLElement>("#edBar [data-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mode === m))); showChosen(); frameChosen(); drawInspector(); }
EDIT.frame = frameChosen;
EDIT.escape = () => { if (EDIT.mode === "alone") setViewMode("valley"); else closeEditor(); };

/* every frame: keep things hidden, turn, and bring the near plane in for close-ups */
export const looksMats = () => Object.values(looks).map((L) => L.mat);
