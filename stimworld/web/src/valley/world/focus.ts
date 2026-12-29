/* focus (world)
   For: flying to a place so all of it fits on the screen.
   Remember: it measures what's drawn, not the group's own spot. */
import * as THREE from "three";
import { PICK_ONLY } from "./places";
import { camera } from "./renderer";
import type { Model } from "./types";
import { fly, goal } from "./view";

/* Fly to what's actually drawn. Many places are built at world coordinates inside a group that sits at the origin,
   so the group's own position is the middle of the map, not the place: measure the visible meshes instead
   (leaving out invisible pick boxes and hidden parts, such as heap pieces not yet earned), aim a little below
   their middle and back off far enough to see the whole thing. */
const _fb = new THREE.Box3(), _fm = new THREE.Box3();
/** The box around what is drawn of a model. */
export function visibleBox(root: Model) {
  _fb.makeEmpty(); root.updateMatrixWorld(true);
  const walk = (o: Model) => { if (!o.visible) return;
    if (o.isMesh && o.material !== PICK_ONLY && o.geometry) { if (!o.geometry.boundingBox!) o.geometry.computeBoundingBox(); _fm.copy(o.geometry.boundingBox!).applyMatrix4(o.matrixWorld); _fb.union(_fm); }
    o.children.forEach(walk); };
  walk(root); return _fb;
}
export function focusOn(root: Model) {
  const b = visibleBox(root);
  if (b.isEmpty()) { const pos = new THREE.Vector3(); root.getWorldPosition(pos); fly({ target: pos.setY(Math.max(0, pos.y)), dist: Math.min(goal.dist, 900) }); return; }
  const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3()), R = Math.max(sz.x, sz.z, sz.y * 1.3) / 2;
  const dist = Math.min(1400, Math.max(240, (R / Math.sin((camera.fov * Math.PI) / 360)) * 1.5));
  fly({ target: c.setY(b.min.y + sz.y * 0.35), dist, pitch: Math.min(Math.max(goal.pitch, 0.32), 0.75) });
}
