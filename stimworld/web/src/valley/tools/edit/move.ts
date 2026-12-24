/* move (tool)
   For: picking up a building, dragging it, turning it and raising it.
   Remember: ruins and homes can move. The land can't. */
import * as THREE from "three";
import { camera, canvas, renderer } from "../../world/renderer";
import { EDIT } from "../../world/view";
import { toast } from "../../panels/toast";
import { drawInspector } from "./inspector";
import { LAY, ORIG, placeBuilding, saveLayout, startOf } from "./layout";
import { chooseModel } from "./show";
import { mouse, ray } from "../pick";

// moving: with Move on, dragging on the map slides the picked building; R or the buttons turn it
const chosenBuilding = () => { const a = EDIT.cur.length === 1 ? EDIT.cur[0] : null; return a && a.bkey && !a.yard ? a : null; };
export const flatPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), planePoint = new THREE.Vector3();
function pointAtHeight(e: PointerEvent, y: number) { const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, camera); flatPlane.constant = -y; return ray.ray.intersectPlane(flatPlane, planePoint) ? planePoint.clone() : null; }
let fixedSaidAt = 0;
EDIT.grab = (e: any) => {
  if (!EDIT.moving) return false;
  const hit = EDIT.itemAt(e);
  if (hit && hit.bkey && !hit.yard) { if (!EDIT.sel || EDIT.sel.item !== hit.id) { EDIT.scrollTo = true; chooseModel({ item: hit.id }, false); } }
  else if (!chosenBuilding()) { // nothing picked that moves: the drag orbits the view as usual
    if (hit && Date.now() - fixedSaidAt > 4000) { fixedSaidAt = Date.now(); toast(hit.id === "roads" || hit.id === "city" ? `${hit.name} move in Build` : `${hit.name} stay${/s$/.test(hit.name) ? "" : "s"} where ${/s$/.test(hit.name) ? "they are" : "it is"}`); }
    return false;
  } // else: a drag anywhere else moves what's already picked
  const a = chosenBuilding(); if (!a) return false; startOf(a); const B = ORIG.get(a.bkey), m = LAY.moves[a.bkey] || { dx: 0, dz: 0, a: 0 };
  const g = pointAtHeight(e, B.py); if (!g) return false; EDIT.drag = { a, g0: g, d0: { ...m } }; return true; };
EDIT.dragTo = (e: any) => { const D = EDIT.drag, B = ORIG.get(D.a.bkey), g = pointAtHeight(e, B.py); if (!g) return;
  const snap = (v: number) => Math.round(v / 5) * 5;
  LAY.moves[D.a.bkey] = { ...D.d0, dx: snap(D.d0.dx + g.x - D.g0.x), dz: snap(D.d0.dz + g.z - D.g0.z) }; placeBuilding(D.a.bkey); EDIT.helpers.forEach((h: any) => h.update()); };
EDIT.drop = () => { EDIT.drag = null; saveLayout(); drawInspector(); };
EDIT.lift = (step: any) => { const a = chosenBuilding(); if (!a) return; const m = LAY.moves[a.bkey] || { dx: 0, dz: 0, a: 0 }; LAY.moves[a.bkey] = { ...m, dy: Math.round(((m.dy || 0) + step) * 10) / 10 };
  placeBuilding(a.bkey); EDIT.helpers.forEach((h: any) => h.update()); saveLayout(); drawInspector(); renderer.shadowMap.needsUpdate = true; };
EDIT.turn = (dir: any) => { const a = chosenBuilding(); if (!a) return; const m = LAY.moves[a.bkey] || { dx: 0, dz: 0, a: 0 }; LAY.moves[a.bkey] = { ...m, a: m.a + (dir * Math.PI) / 12 }; placeBuilding(a.bkey); EDIT.helpers.forEach((h: any) => h.update()); saveLayout(); drawInspector(); };
