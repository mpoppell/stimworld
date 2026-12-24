/* layout (tool)
   For: where you've moved, swapped and added buildings, and saving that.
   Remember: LAY is the one copy. */
import * as THREE from "three";
import { changed } from "../../world/changes";
import { height } from "../../world/hills";
import { getStore, LIVE } from "../../world/live";
import { PICK_ONLY, places } from "../../world/places";
import { camera, renderer, scene } from "../../world/renderer";
import type { Added, Asset, Layout, Model } from "../../world/types";
import { EDIT, view } from "../../world/view";
import { aimBattery } from "../../organisms/battery";
import { COLONY } from "../../organisms/folk/folk";
import { BUILD } from "../../organisms/homes/kinds";
import { drawCity } from "../build/draw";
import { fillCatalogue } from "./models";
import { editStore, setEditStore } from "./notes";
import { setNear } from "./tick";

/* the layout: buildings moved, turned, replaced or added in the editor. Saved here and in the artifact
   ("layout/valley"), and applied every time the valley loads, so the game shows them too. */
const LAYOUT_KEY = "landfall-layout" + (LIVE ? "-live" : ""); // live and sample layouts never mix: Stimworld's copy is the one that counts
export let LAY: Layout = { moves: {}, swaps: {}, added: [], savedAt: 0 }, layTimer: any, nextAdd = 1;
export const setNextAdd = (v: number) => (nextAdd = v);
try { const j = JSON.parse(localStorage.getItem(LAYOUT_KEY) || "null"); if (j) LAY = { moves: {}, swaps: {}, added: [], ...j }; } catch (e) {}
export const ORIG = new Map(), REPL = new Map(), ADDED = new Map();
const seedOf = (k: string) => { let h = 7; for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 100000; return h; };
const castShadows = (g: Model) => g.traverse((o: any) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
export function startOf(a: Asset) { // where a building started: its parts, and the centre it turns about
  if (ORIG.has(a.bkey)) return ORIG.get(a.bkey);
  const movers = [...a.objs], S = a.place && places[a.place] && places[a.place].struct; if (S && S.lot) movers.push(S.lot);
  movers.forEach((o) => { if (!o.userData.home) o.userData.home = { x: o.position.x, y: o.position.y, z: o.position.z, ry: o.rotation.y }; });
  const b = new THREE.Box3(); a.objs.forEach((o: any) => b.expandByObject(o)); const c = b.isEmpty() ? new THREE.Vector3(movers[0].position.x, 0, movers[0].position.z) : b.getCenter(new THREE.Vector3());
  const B = { movers, px: c.x, pz: c.z, py: height(c.x, c.z) }; ORIG.set(a.bkey, B); return B;
}
export function countHomes() {
  COLONY.homes.push(() => LAY.added.map((en: Added) => { const g = ADDED.get(en.id); return g && { key: "add:" + en.id, p: g.position }; }).filter(Boolean));
}
export function makeAdded(en: Added) { const g = BUILD[en.kind][1](1.05, seedOf("add" + en.id)); g.position.set(en.x, height(en.x, en.z), en.z); castShadows(g); scene.add(g); ADDED.set(en.id, g); return g; }
export function placeBuilding(bkey: string) {
  const B = ORIG.get(bkey); if (!B) return;
  const m = LAY.moves[bkey] || { dx: 0, dz: 0, a: 0 }, sw = LAY.swaps[bkey], nx = B.px + m.dx, nz = B.pz + m.dz, dy = height(nx, nz) - B.py, ca = Math.cos(m.a), sa = Math.sin(m.a);
  B.movers.forEach((o: any) => { const h = o.userData.home, rx = h.x - B.px, rz = h.z - B.pz;
    o.position.set(nx + rx * ca + rz * sa, h.y + dy + (m.dy || 0), nz - rx * sa + rz * ca); o.rotation.y = h.ry + m.a; o.updateMatrixWorld(true); });
  let r = REPL.get(bkey);
  if (r && r.userData.kind !== sw) { scene.remove(r); REPL.delete(bkey); r = null; }
  if (sw && sw !== "none" && BUILD[sw] && !r) { r = BUILD[sw][1](1.05, seedOf(bkey)); r.userData.kind = sw; castShadows(r); scene.add(r); REPL.set(bkey, r); }
  if (r) { r.position.set(nx, height(nx, nz) + (m.dy || 0), nz); r.rotation.y = m.a; r.updateMatrixWorld(true); }
  const was = !!B.swapped; B.swapped = !!sw; if (bkey === "power") aimBattery();
  if (was && !sw) B.movers.forEach((o: any) => { if (o.material !== PICK_ONLY) o.visible = true; });
  renderer.shadowMap.needsUpdate = true;
}
export function applyAll() {
  LAY.added.forEach((en) => { if (!ADDED.has(en.id)) makeAdded(en); nextAdd = Math.max(nextAdd, en.id + 1); });
  fillCatalogue(); ORIG.forEach((_, k) => placeBuilding(k)); drawCity();
}
export function saveLayout() {
  LAY.savedAt = Date.now();
  try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(LAY)); } catch (e) {}
  clearTimeout(layTimer); layTimer = setTimeout(() => { if (editStore) editStore.doc("layout/valley").set(LAY).catch(() => {}); }, 700);
}
EDIT.always = () => {
  const n = Math.max(2, Math.min(40, view.dist * 0.02)); // the near plane follows the zoom, so close-ups don't clip
  if (Math.abs(camera.near - n) > 0.5) { camera.near = n; camera.updateProjectionMatrix(); setNear(n); }
  ORIG.forEach((B) => { if (B.swapped) B.movers.forEach((o: any) => { if (o.visible) o.visible = false; }); }); };
/** Done once your saved layout has been asked for, whether or not there was one. */
export let layoutReady: Promise<void> = Promise.resolve();
export function loadLayout() {
  layoutReady = (async () => { try { const db = await getStore(); if (!db) return; setEditStore(db);
    const snap = await db.doc("layout/valley").get();
    if (snap.exists) { const r = snap.data(); if ((r.savedAt || 0) > LAY.savedAt) { LAY = { moves: {}, swaps: {}, added: [], ...r }; try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(LAY)); } catch (e) {} applyAll(); changed(); } else if (LAY.savedAt > (r.savedAt || 0)) saveLayout(); }
    else if (LAY.savedAt) saveLayout(); } catch (e) {} })();
}
