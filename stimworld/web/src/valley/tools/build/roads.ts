/* roads (tool)
   For: the roads you build: their shape, length and look.
   Remember: they're drawn like the town's own streets. */
import * as THREE from "three";
import { riverDist } from "../../world/hills";
import { roadDist } from "../../world/streets";
import type { CityRoad, Spot } from "../../world/types";
import { LOOK, looks } from "../../atoms/looks";
import { LIT } from "../../atoms/materials";
import { concat } from "../../atoms/merge";
import { COBL, COBT, FLAGL, FLAGT } from "../../atoms/stone";
import { street } from "../../land/street";
import { nearRuin } from "./city";

// A road is a start a, an end b and, if it bends, a control point c (a smooth curve, as in Cities: Skylines).
// Everything below works on its path: the curve as a run of short straight pieces.
const PATHS = new WeakMap();
export function pathOf(r: CityRoad) {
  const key = JSON.stringify([r.a, r.b, r.c]), hit2 = PATHS.get(r); if (hit2 && hit2.key === key) return hit2.pts;
  let pts = [r.a, r.b];
  if (r.c) { const L = Math.hypot(r.c[0] - r.a[0], r.c[1] - r.a[1]) + Math.hypot(r.b[0] - r.c[0], r.b[1] - r.c[1]), n = Math.max(6, Math.ceil(L / 30)); pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; pts.push([u * u * r.a[0] + 2 * u * t * r.c[0] + t * t * r.b[0], u * u * r.a[1] + 2 * u * t * r.c[1] + t * t * r.b[1]]); } }
  PATHS.set(r, { key, pts }); return pts;
}
export const lenOf = (pts: Spot[]) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
export function stepsAlong(pts: Spot[], step: number) { // points every `step` along a path, each with its direction and distance along
  const out = [], L = lenOf(pts), n = Math.max(1, Math.ceil(L / step)); let seg = 1, acc = 0;
  for (let i = 0; i <= n; i++) { const s = (L * i) / n;
    while (seg < pts.length - 1 && acc + Math.hypot(pts[seg][0] - pts[seg - 1][0], pts[seg][1] - pts[seg - 1][1]) < s) { acc += Math.hypot(pts[seg][0] - pts[seg - 1][0], pts[seg][1] - pts[seg - 1][1]); seg++; }
    const p0 = pts[seg - 1], p1 = pts[seg], sl = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || 1, t = Math.min(1, Math.max(0, (s - acc) / sl));
    out.push({ x: p0[0] + (p1[0] - p0[0]) * t, z: p0[1] + (p1[1] - p0[1]) * t, tx: (p1[0] - p0[0]) / sl, tz: (p1[1] - p0[1]) / sl, s }); }
  for (let i = 1; i < out.length - 1; i++) { const tx = out[i + 1].x - out[i - 1].x, tz = out[i + 1].z - out[i - 1].z, l = Math.hypot(tx, tz) || 1; out[i].tx = tx / l; out[i].tz = tz / l; } // smooth turning
  return out;
}
export const distanceToRoad = (x: number, z: number, r: CityRoad) => { const P = pathOf(r); let best = 1e9;
  for (let i = 1; i < P.length; i++) { const [ax, az] = P[i - 1], [bx, bz] = P[i], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) best = d; }
  return best; };
// a road you build: the same cobbled street as the town's (see street), stopping its kerbs where it meets another road
export const ROAD_WIDTH = 44;
export function roadMesh(r: CityRoad, others: CityRoad[] = []) {
  const st = street(pathOf(r), { W: ROAD_WIDTH, near: (x, z, d) => roadDist(x, z) < d || others.some((o) => distanceToRoad(x, z, o) < d), seed: r.id || 0 }), grp = new THREE.Group();
  [[st.road, COBL], [st.side, FLAGL]].forEach(([g, mat]: any[]) => { if (!g) return; const m = new THREE.Mesh(g, looks[LOOK] && looks[LOOK].toon ? (mat === COBL ? COBT : FLAGT) : mat); m.receiveShadow = true; grp.add(m); });
  if (st.kerbs.length) { const m2 = new THREE.Mesh(concat(st.kerbs), LIT); m2.castShadow = m2.receiveShadow = true; grp.add(m2); }
  grp.userData.walkways = st.walkways;
  return grp;
}
export function roadOk(r: CityRoad) {
  const P = pathOf(r); if (lenOf(P) < 60) return "Make it a little longer";
  if (r.c) { const t0 = [r.c[0] - r.a[0], r.c[1] - r.a[1]], t1 = [r.b[0] - r.c[0], r.b[1] - r.c[1]], turn = Math.acos(Math.max(-1, Math.min(1, (t0[0] * t1[0] + t0[1] * t1[1]) / ((Math.hypot(...t0) * Math.hypot(...t1)) || 1))));
    if (turn > 2.2) return "That bends back on itself: move the end round"; }
  for (const { x, z } of stepsAlong(P, 20)) {
    if (riverDist(x, z) < 90) return "Roads can't cross the river yet: bridges come later"; if (nearRuin(x, z, 120)) return "There's a building in the way"; }
  return "";
}
