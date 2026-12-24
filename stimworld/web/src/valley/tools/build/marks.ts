/* marks (tool)
   For: the rings and ghosts that show where something will go.
   Remember: green means it fits, and red means it doesn't. */
import * as THREE from "three";
import { changed } from "../../world/changes";
import { height } from "../../world/hills";
import { camera, canvas, scene } from "../../world/renderer";
import type { Model } from "../../world/types";
import { PAL } from "../../atoms/palette";
import { toast } from "../../world/toast";
import { city, CITY, PLAN } from "./city";
import { drawCity } from "./draw";
import { nameOf, recordOf, refundOf } from "./place";
import { PROP_MODELS, PROPS } from "./propKinds";
import { lenOf, pathOf, ROAD_WIDTH, roadMesh, stepsAlong } from "./roads";
import { LAY, saveLayout } from "../edit/layout";
import { ALWAYS_SHOWN } from "../edit/state";
import { mouse, ray } from "../pick";

/* the ghost: what you're about to place, on a green ring where it fits and a red one where it doesn't */
export const RING_OK = new THREE.MeshBasicMaterial({ color: PAL.lightGreyGreen, transparent: true, opacity: 0.55, depthWrite: false }), RING_NO = new THREE.MeshBasicMaterial({ color: PAL.orangePink, transparent: true, opacity: 0.6, depthWrite: false });
const MARK = new THREE.MeshBasicMaterial({ color: PAL.coral, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false }); // remove markers show through buildings
export const buildRing: THREE.Mesh<THREE.BufferGeometry, THREE.Material> = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), RING_OK);
 buildRing.rotation.x = -Math.PI / 2;
 buildRing.renderOrder = 5;
 buildRing.visible = false;
export function addRing() {
    scene.add(buildRing);
}
export let ghost: any = null, roadPreview: any = null, buildMarks: any[] = [];
export const setRoadPreview = (v: any) => (roadPreview = v);
export const setBuildMarks = (v: any[]) => (buildMarks = v);
export function clearGhost() { if (ghost) scene.remove(ghost); ghost = null; if (roadPreview) scene.remove(roadPreview); roadPreview = null; buildMarks.forEach((m) => scene.remove(m)); buildMarks = []; buildRing.visible = false; }
export function ghostFor() { if (ghost) scene.remove(ghost); ghost = null; if (PLAN.kind && PROP_MODELS[PLAN.kind]) { ghost = PROP_MODELS[PLAN.kind](); ghost.visible = false; scene.add(ghost); } }
let highlighted: any = null; // the highlight on what's picked: the road itself drawn over in colour, or a ring
export function highlight(key: string | null, mat?: THREE.Material) {
  if (highlighted) { scene.remove(highlighted); highlighted = null; } buildRing.visible = false; if (!key) return;
  const [t, r]: any[] = recordOf(key); if (!r) return;
  if (t === "road") { highlighted = roadMesh(r); highlighted.traverse((o: Model) => { if (o.isMesh) { o.material = mat; o.renderOrder = 6; } }); highlighted.position.y = 0.8; scene.add(highlighted); return; }
  const pts = t === "zone" ? r.plots : [r], cx = pts.reduce((s2: any, q: any) => s2 + q.x, 0) / pts.length, cz = pts.reduce((s2: any, q: any) => s2 + q.z, 0) / pts.length;
  const rad = t === "zone" ? Math.max(...pts.map((q: any) => Math.hypot(q.x - cx, q.z - cz))) + 80 : Math.max(30, PROPS[r.kind][3] * 1.1);
  buildRing.material = mat!; buildRing.position.set(cx, Math.max(height(cx, cz), 0) + 4, cz); buildRing.scale.setScalar(rad); buildRing.visible = true;
}
export function removeKey(key: string) {
  const [t, r]: any[] = recordOf(key); if (!r) return; const c = city(), before = JSON.stringify(c), back = refundOf(key), name = nameOf(key);
  if (t === "road") { c.roads = c.roads.filter((x) => x !== r); c.zones = c.zones.filter((z) => z.road !== r.id); } else if (t === "zone") c.zones = c.zones.filter((x) => x !== r); else c.props = c.props.filter((x) => x !== r);
  PLAN.sel = null; highlight(null); saveLayout(); drawCity(); markAll(); changed();
  toast(`Removed ${name.toLowerCase()}: ${back} supplies back`, () => { LAY.city = JSON.parse(before); saveLayout(); drawCity(); markAll(); changed(); });
}
// with Remove on, everything you've built gets a red marker, so it's clear what can go
export function markAll() {
  buildMarks.forEach((m) => scene.remove(m)); buildMarks = []; if (PLAN.tool !== "remove") return; const c = city();
  const dot = (x: number, z: number, rad: number) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 40), MARK); m.rotation.x = -Math.PI / 2; m.position.set(x, Math.max(height(x, z), 0) + 3.5, z); m.scale.setScalar(rad); m.renderOrder = 5; scene.add(m); buildMarks.push(m); };
  c.props.forEach((q) => dot(q.x, q.z, Math.max(26, PROPS[q.kind][3])));
  c.zones.forEach((z) => z.plots.forEach((q) => dot(q.x, q.z, 62)));
  c.roads.forEach((r) => { const m = stepsAlong(pathOf(r), lenOf(pathOf(r)) / 2)[1]; if (m) dot(m.x, m.z, ROAD_WIDTH); });
}
export function builtAt(e: PointerEvent) { const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, camera);
  const h = ray.intersectObject(CITY, true)[0]; if (!h) return null; let o = h.object; while (o.parent && o.parent !== CITY) o = o.parent; return o.parent === CITY ? o : null; }
ALWAYS_SHOWN.add(buildRing);
