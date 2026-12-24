/* model (organism)
   For: the house's model, built from its plan.
   Remember: it can be drawn whole, or cut open to show the rooms. */
import * as THREE from "three";
import type { MeshOptions } from "../../world/types";
import { addAt, box, mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { buildDevice } from "./devices";
import { buildPieces } from "./pieces";
import { DEVICES, FLOOR_H, HOUSE_WALLS, INNER, OUTER, roomOf, ROOMS } from "./plan";
import { shapes } from "./shapes";

/** Build one floor's shell, furniture and devices into g. S: units per metre; cut: the dollhouse version. */
export function buildHouse(S: number, cut: boolean, mats: any, plan = false) {
  const root = new THREE.Group(), floors = [new THREE.Group(), new THREE.Group()], devMeshes: any[] = [];
  floors.forEach((fg) => root.add(fg));
  const WALL_H = cut ? 1.05 : FLOOR_H, wallCol = [PAL.lightGrey, PAL.lightGrey], extCol = [PAL.burntUmber, PAL.lightPink]; // cream inside; brick outside downstairs, as on the garage front
  const { rect, cyl } = shapes(S);
  // floors and room slabs
  ROOMS.forEach((R) => R.r.forEach(([a, b, c, d]) => rect(floors[R.f], a - 0.06, b - 0.06, c + 0.06, d + 0.06, -0.12, 0.12, R.floor, { seed: 3, wood: R.floor === PAL.sienna })));
  if (!cut && !plan) { rect(floors[1], 0, 0, 8.2, 5.2, -0.25, 0.25, PAL.lightPink); rect(floors[1], 0, 5.2, 4.82, 7.0, -0.25, 0.25, PAL.lightPink); } // the floor between storeys
  // walls, with door, window and glass openings
  HOUSE_WALLS.forEach((list, f) => list.forEach(([x1, z1, x2, z2, ext, open]) => {
    const L = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / L, uz = (z2 - z1) / L, t = ext ? OUTER : INNER, ang = Math.atan2(-uz, ux);
    const nx = -uz, nz = ux; // one side of the wall; windows light the room on whichever side is indoors
    const seg = (s0: number, s1: number, y0: number, y1: number, color: string, o?: MeshOptions) => { if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return; const m = box((s1 - s0) * S, (y1 - y0) * S, t * S, color, 0, 0, 0, { jitter: 0.02, ...o });
      m.position.set((x1 + ux * (s0 + s1) / 2) * S, ((y0 + y1) / 2) * S, (z1 + uz * (s0 + s1) / 2) * S); m.rotation.y = ang; floors[f].add(m); return m; };
    const col = ext && !cut ? extCol[f] : wallCol[f];
    let s = 0; const cuts = open.slice().sort((a, b) => a[0] - b[0]);
    for (const [o0, o1, kind] of cuts) {
      seg(s, o0, 0, WALL_H, col);
      const mx = x1 + ux * (o0 + o1) / 2, mz = z1 + uz * (o0 + o1) / 2, R = roomOf(f, mx + nx * 0.4, mz + nz * 0.4) || roomOf(f, mx - nx * 0.4, mz - nz * 0.4);
      const glass = (R && mats.glass[R.id]) || mats.glass._;
      if (kind === "win") { seg(o0, o1, 0, Math.min(0.9, WALL_H), col); seg(o0, o1, 0.9, 0.97, PAL.grey94); if (!cut) { seg(o0, o1, 2.1, WALL_H, col); const gl = seg(o0, o1, 0.97, 2.1, PAL.pureWhite); gl!.material = glass; } }
      else if (kind === "glass") { if (!cut) { seg(o0, o1, 2.3, WALL_H, col); const gl = seg(o0, o1, 0.02, 2.3, PAL.pureWhite); gl!.material = glass; for (let q = o0; q <= o1 + 0.01; q += (o1 - o0) / 3) seg(q - 0.03, q + 0.03, 0, 2.3, PAL.darkGreyBlue); } else seg(o0, o1, 0, 0.05, PAL.darkGreyBlue); }
      else if (kind === "door") { if (!cut) seg(o0, o1, 2.1, WALL_H, col); if (ext && !cut) seg(o0, o1, 0, 2.1, PAL.milkChocolate, { wood: true }); }
      else if (kind === "garage") { if (!cut) { seg(o0, o1, 2.2, WALL_H, col); for (let y = 0; y < 2.2; y += 0.22) seg(o0, o1, y, y + 0.2, PAL.white, { metal: true }); } else seg(o0, o1, 0, 0.08, PAL.grey57); }
      s = o1;
    }
    seg(s, L, 0, WALL_H, col);
    if (cut) seg(0, L, WALL_H, WALL_H + 0.02, PAL.dullPurple); // a dark cap where the wall is cut, so it reads as a section
  }));
  // stairs: up from the entry towards the landing
  for (let k = 0; k < 14; k++) { const z1 = 5.17 - k * 0.255, h = (k + 1) * (FLOOR_H / 14); if (cut && h > 1.6) break; // open treads, so the space underneath (Dee's dock) shows
    rect(floors[0], 3.7, z1 - 0.27, 4.72, z1, h - 0.05, 0.05, PAL.paleBrown, { wood: true }); if (k < 3) rect(floors[0], 3.7, z1 - 0.255, 4.72, z1, 0, h - 0.05, PAL.paleBrown, { wood: true }); }
  { const L = 14 * 0.255, rise = FLOOR_H, n = cut ? 8 / 14 : 1; [3.72, 4.7].forEach((x) => { const st = box(0.05 * S, 0.25 * S, (L * n + 0.3) * S, PAL.milkChocolate, 0, 0, 0, { wood: true }); st.rotation.x = Math.atan2(rise, L); st.position.set(x * S, ((rise * n) / 2) * S, (5.17 - (L * n) / 2) * S); floors[0].add(st); }); }
  const pieces = buildPieces(floors, S, cut, plan);
  DEVICES.filter((d) => cut || plan || d.outside || d.kind === "garagedoor" || d.kind === "camera").forEach((d) => devMeshes.push(buildDevice(d, floors, S, cut))); // the valley model only shows what's outside
  if (!cut && !plan) { // roofs: hipped over the upstairs, a skillion over the downstairs bit that pokes out; tiles the colour of the render's shadow
    const hip = (x0: number, z0: number, x1: number, z1: number, y: number, h: number, color: string) => { const w = (x1 - x0) * S, d = (z1 - z0) * S, rd = Math.min(w, d) / 2, alongX = w >= d, pts: any[] = [];
      const P = (x: number, yy: number, z: number) => new THREE.Vector3(x0 * S + x, (y + yy) * S, z0 * S + z), A = P(0, 0, 0), B = P(w, 0, 0), C = P(w, 0, d), D = P(0, 0, d);
      const R1 = alongX ? P(rd, h, d / 2) : P(w / 2, h, rd), R2 = alongX ? P(w - rd, h, d / 2) : P(w / 2, h, d - rd);
      const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => pts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      if (alongX) { tri(A, R1, B); tri(B, R1, R2); tri(D, C, R2); tri(D, R2, R1); tri(A, D, R1); tri(B, R2, C); } else { tri(A, R1, B); tri(D, C, R2); tri(A, D, R1); tri(D, R2, R1); tri(B, R1, R2); tri(B, R2, C); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); geo.computeVertexNormals();
      const m = mesh(geo, color, { jitter: 0.05 }); m.material = m.material.clone(); m.material.side = THREE.DoubleSide; root.add(m); };
    const top = 2 * FLOOR_H + 0.25;
    hip(-0.35, -0.35, 8.55, 5.55, top, 1.3, PAL.grey31); hip(-0.35, 5.0, 5.17, 7.35, top, 1.0, PAL.grey31);
    const sk = box(3.7 * S, 0.15 * S, 2.3 * S, PAL.grey31, 6.6 * S, (FLOOR_H + 0.25) * S, 6.05 * S); sk.rotation.x = 0.12; root.add(sk);
    floors[1].position.y = FLOOR_H * S;
  }
  // outside: the courtyard (paving, lawn, a fence, a small table and chairs, assumed), the front path and garden
  const out = new THREE.Group(); root.add(out);
  rect(out, 8.3, 0, 9.1, 8.4, -0.05, 0.05, PAL.cloudyBlue); rect(out, 9.1, 0, 11.3, 8.4, -0.05, 0.04, PAL.dullGreen);
  for (let z = 0; z < 8.4; z += 0.6) rect(out, 11.3, z, 11.4, z + 0.55, 0, cut ? 0.5 : 1.8, PAL.dirtBrown, { wood: true });
  cyl(out, 8.7, 3.0, 0, 0.3, 0.72, PAL.milkChocolate, { wood: true }); cyl(out, 8.7, 2.4, 0, 0.18, 0.45, PAL.milkChocolate); cyl(out, 8.7, 3.6, 0, 0.18, 0.45, PAL.milkChocolate);
  rect(out, 3.75, 6.98, 4.65, 10.0, -0.05, 0.05, PAL.cloudyBlue); rect(out, 0.2, 7.0, 3.5, 10.0, -0.05, 0.04, PAL.grey57); // front path and the driveway
  for (let k = 0; k < 6; k++) addAt(out, mesh(new THREE.IcosahedronGeometry(0.55 * S, 1), [PAL.emerald, PAL.teal, PAL.dullGreen][k % 3], { seed: 900 + k, jitter: 0.12 }), (5.2 + (k % 3) * 1.6) * S, 0.5 * S, (7.9 + Math.floor(k / 3) * 1.3) * S);
  floors[0].add(out); root.remove(out);
  return { root, floors, devMeshes, pieces };
}
