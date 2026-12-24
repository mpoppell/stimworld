/* place (tool)
   For: working out where a click lands, and whether something fits there.
   Remember: roads join up with the ends of other roads. */
import * as THREE from "three";
import { height, riverDist } from "../../world/hills";
import { camera, canvas } from "../../world/renderer";
import { roadDist } from "../../world/streets";
import type { Spot } from "../../world/types";
import { city, nearRuin, PLAN, PLOT_COST, ROAD_COST, supplies } from "./city";
import { builtAt } from "./marks";
import { PROPS } from "./propKinds";
import { distanceToRoad, lenOf, pathOf, ROAD_WIDTH } from "./roads";
import { LAY, ORIG } from "../edit/layout";
import { flatPlane } from "../edit/move";
import { hit, mouse, ray } from "../pick";

const groundPoint = new THREE.Vector3();
export function pointOnGround(e: PointerEvent) { // where the pointer meets the ground: a few steps of plane-then-terrain, cheaper than a full raycast
  const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, camera);
  let y = 0; for (let i = 0; i < 4; i++) { flatPlane.constant = -y; if (!ray.ray.intersectPlane(flatPlane, groundPoint)) return null; y = Math.max(height(groundPoint.x, groundPoint.z), 0); } return [Math.round(groundPoint.x / 5) * 5, Math.round(groundPoint.z / 5) * 5];
}
// the stretch being drawn: straight; curved through the bend you placed; or freeform, leaving the last stretch's end
// in the direction it was going (the bend sits along that line, so the road carries on smoothly)
export function draftRoad(q: Spot) {
  const a = PLAN.start;
  if (PLAN.mode === "curve" && PLAN.bend) return { a, b: q, c: PLAN.bend };
  if (PLAN.mode === "free" && PLAN.tan) { const d = Math.hypot(q[0] - a[0], q[1] - a[1]), k = d * 0.45; if (d > 40) return { a, b: q, c: [Math.round(a[0] + PLAN.tan[0] * k), Math.round(a[1] + PLAN.tan[1] * k)] }; }
  return { a, b: q };
}
export function tangentAt(q: Spot) { // carrying on from the end of a road you've built: the direction it was heading
  for (const r of city().roads) { const P = pathOf(r), n = P.length;
    if (Math.hypot(r.b[0] - q[0], r.b[1] - q[1]) < 1) { const p0 = P[n - 2], l = Math.hypot(q[0] - p0[0], q[1] - p0[1]) || 1; return [(q[0] - p0[0]) / l, (q[1] - p0[1]) / l]; }
    if (Math.hypot(r.a[0] - q[0], r.a[1] - q[1]) < 1) { const p1 = P[1], l = Math.hypot(q[0] - p1[0], q[1] - p1[1]) || 1; return [(q[0] - p1[0]) / l, (q[1] - p1[1]) / l]; } }
  return null;
}
export function snapNode(p: Spot) { let best: any = null, bd = 45; city().roads.forEach((r) => [r.a, r.b].forEach((q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d < bd) { bd = d; best = q; } })); return best ? [...best] : p; }
export function propOk(kind: string, p: Spot) { const rad = PROPS[kind][3];
  if (PROPS[kind][1] > supplies()) return "Not enough supplies yet"; if (riverDist(p[0], p[1]) < rad * 0.5) return "Not in the river"; if (nearRuin(p[0], p[1], rad + 70)) return "There's a building in the way";
  if (city().roads.some((r) => distanceToRoad(p[0], p[1], r) < 82 + rad * 0.4) || roadDist(p[0], p[1]) < 82 + rad * 0.4) return "Not on the road"; return ""; }
// what you've built under the pointer: a direct hit, or failing that the nearest thing within reach of where you
// pointed, so thin fences, lamps and the flat road are easy to pick. Returns "road:id", "plot:zoneId" or "prop:id".
export function pickBuilt(e: PointerEvent) {
  const o = builtAt(e); if (o) { const [t, id] = o.userData.cityKey.split(":"); return t + ":" + id; }
  const p: any = pointOnGround(e); if (!p) return null; const c = city(); let best = null, bd = 1e9;
  c.props.forEach((q) => { const d = Math.hypot(q.x - p[0], q.z - p[1]) - Math.max(36, PROPS[q.kind][3]); if (d < 0 && d < bd) { bd = d; best = "prop:" + q.id; } });
  c.zones.forEach((z) => z.plots.forEach((q) => { const d = Math.hypot(q.x - p[0], q.z - p[1]) - 70; if (d < 0 && d < bd) { bd = d; best = "plot:" + z.id; } }));
  if (!best) c.roads.forEach((r) => { const d = distanceToRoad(p[0], p[1], r) - (ROAD_WIDTH + 36); if (d < 0 && d < bd) { bd = d; best = "road:" + r.id; } });
  return best;
}
export function nameOf(key: string) { const [t, r]: any[] = recordOf(key); if (!r) return ""; return t === "road" ? "Road" : t === "zone" ? `Zoned plots (${r.plots.length})` : PROPS[r.kind][0]; }
export function ruinAt(e: PointerEvent) { const k = hit(e); return k && /^(ruin|walls):/.test(k) && ORIG.has(k) && !LAY.swaps[k] ? k : null; }
export function recordOf(key: string) { const c = city(), [t, id] = key.split(":"); const n = +id;
  return t === "road" ? ["road", c.roads.find((r) => r.id === n)] : t === "plot" ? ["zone", c.zones.find((z) => z.id === n)] : ["prop", c.props.find((p) => p.id === n)]; }
export function refundOf(key: string) { const [t, r]: any[] = recordOf(key); if (!r) return 0;
  return t === "road" ? ROAD_COST(lenOf(pathOf(r))) + city().zones.filter((z) => z.road === r.id).reduce((s, z) => s + z.plots.length * PLOT_COST, 0) : t === "zone" ? r.plots.length * PLOT_COST : PROPS[r.kind][1]; }
