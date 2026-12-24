/* hover (tool)
   For: what moving the pointer shows while building.
   Remember: it changes nothing. */
import * as THREE from "three";
import { changed } from "../../world/changes";
import { height } from "../../world/hills";
import { scene } from "../../world/renderer";
import type { Model } from "../../world/types";
import { city, PLAN, PLOT_COST, plotsFor, ROAD_COST, supplies } from "./city";
import { buildMarks, buildRing, ghost, highlight, RING_NO, RING_OK, roadPreview, setBuildMarks, setRoadPreview } from "./marks";
import { draftRoad, nameOf, pickBuilt, pointOnGround, propOk, refundOf, ruinAt, snapNode } from "./place";
import { PROPS } from "./propKinds";
import { distanceToRoad, lenOf, pathOf, ROAD_WIDTH, roadMesh, roadOk } from "./roads";
import { LAY, ORIG } from "../edit/layout";

export function buildHover(e: PointerEvent) {
  const said = PLAN.msg; showHover(e); if (PLAN.msg !== said) changed();
}
function showHover(e: PointerEvent) {
  const p: any = pointOnGround(e); PLAN.msg = "";
  if (!p) { buildRing.visible = false; if (ghost) ghost.visible = false; return; }
  if (PLAN.tool === "road") {
    const q: any = snapNode(p); buildRing.visible = true; buildRing.position.set(q[0], Math.max(height(q[0], q[1]), 0) + 4, q[1]); buildRing.scale.setScalar(ROAD_WIDTH);
    if (roadPreview) { scene.remove(roadPreview); setRoadPreview(null); }
    if (PLAN.start) { const r = draftRoad(q), why = roadOk(r), cost = ROAD_COST(lenOf(pathOf(r)));
      setRoadPreview(roadMesh(r, city().roads)); const pm = why || cost > supplies() ? RING_NO : RING_OK; roadPreview.traverse((o: Model) => { if (o.isMesh) o.material = pm; }); scene.add(roadPreview); buildRing.material = why ? RING_NO : RING_OK;
      PLAN.msg = why || (cost > supplies() ? `This stretch costs ${cost}: not enough supplies yet` : `This stretch costs ${cost}`); }
    else buildRing.material = RING_OK;
  } else if ((PLAN.tool === "deco" || PLAN.tool === "service") && ghost) {
    const why = propOk(PLAN.kind, p); ghost.visible = true; ghost.position.set(p[0], height(p[0], p[1]), p[1]); ghost.rotation.y = PLAN.a;
    buildRing.visible = true; buildRing.material = why ? RING_NO : RING_OK; buildRing.position.set(p[0], Math.max(height(p[0], p[1]), 0) + 3, p[1]); buildRing.scale.setScalar(PROPS[PLAN.kind][3]); PLAN.msg = why;
  } else if (PLAN.tool === "zone") {
    buildMarks.forEach((m) => scene.remove(m)); setBuildMarks([]);
    const r = city().roads.map((r): any => [r, distanceToRoad(p[0], p[1], r)]).filter(([, d]) => d < 120).sort((a, b) => a[1] - b[1])[0];
    if (r) { const plots = plotsFor(r[0]), cost = plots.length * PLOT_COST, ok = plots.length && cost <= supplies();
      plots.forEach((pl) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), ok ? RING_OK : RING_NO); m.rotation.x = -Math.PI / 2; m.position.set(pl.x, Math.max(height(pl.x, pl.z), 0) + 4, pl.z); scene.add(m); buildMarks.push(m); });
      PLAN.msg = !plots.length ? "No room for plots along this road" : `${plots.length} plots, ${cost} supplies${cost > supplies() ? ": not enough yet" : ""}`; }
  } else if (PLAN.tool === "remove" || !PLAN.tool) {
    const key = pickBuilt(e), rk = key || !PLAN.tool ? null : ruinAt(e), o: any = null;
    highlight(key || PLAN.sel, key && PLAN.tool === "remove" ? RING_NO : RING_OK);
    if (key) PLAN.msg = PLAN.tool === "remove" ? `Click to remove ${nameOf(key).toLowerCase()}: ${refundOf(key)} supplies back. You can undo it.` : `${nameOf(key)}: click to pick it`;
    if (rk) buildRing.visible = true;
    if (rk) { const B = ORIG.get(rk), m = LAY.moves[rk] || { dx: 0, dz: 0 }; buildRing.material = RING_NO; buildRing.position.set(B.px + m.dx, B.py + 4, B.pz + m.dz); buildRing.scale.setScalar(rk.startsWith("walls") ? 90 : 120); PLAN.msg = "Click to clear this ruin and free up the space. It's free, and Edit can put it back."; } if (o) { const b = new THREE.Box3().setFromObject(o), c2 = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()); buildRing.material = RING_NO; buildRing.position.set(c2.x, b.min.y + 4, c2.z); buildRing.scale.setScalar(Math.max(24, Math.max(s.x, s.z) * 0.6)); PLAN.msg = "Click to remove it, for " + refundOf(o.userData.cityKey) + " supplies back"; }
  }
}
