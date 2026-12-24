/* street (land)
   For: one cobbled street: its surface, kerbs, lamps and weeds.
   Remember: the town's own streets are drawn as one surface in network.ts. */
import * as THREE from "three";
import { height } from "../world/hills";
import { hash, smooth, vnoise } from "../world/random";
import { claimAt, ROADS } from "../world/streets";
import type { Path, Spot, Surface } from "../world/types";
import { addPart, M } from "../atoms/merge";
import { facet } from "../atoms/mesh";
import { PAL } from "../atoms/palette";
import { buildNetwork } from "./network";
import { walkPath } from "./pavements";

/** One cobbled street along a path. W is half the carriageway's width; walks adds flagstone pavements; near(x, z, d)
    says whether another road is within d of a point, so kerbs and pavements stop at junctions instead of crossing them.
    Returns the cobbles, the pavements and the kerb stones as geometries, for the caller to merge. */
export function street(pts: Spot[], { W = 44, walks = true, near = () => false, ext = W * 0.6, seed = 0 }: { W?: number; walks?: boolean; near?(x: number, z: number, d: number): boolean; ext?: number; seed?: number } = {}) {
  const P = walkPath(pts, 24), L = P[P.length - 1].s, f0 = P[0], f1 = P[P.length - 1];
  // an end that runs into another road just carries on a little to close the joint; a dead end gets a turning circle
  const free0 = !near(f0.x - f0.tx * (W + 10), f0.z - f0.tz * (W + 10), W * 0.8), free1 = !near(f1.x + f1.tx * (W + 10), f1.z + f1.tz * (W + 10), W * 0.8);
  const S = [...(free0 ? [] : [{ ...f0, x: f0.x - f0.tx * ext, z: f0.z - f0.tz * ext, s: -ext }]), ...P, ...(free1 ? [] : [{ ...f1, x: f1.x + f1.tx * ext, z: f1.z + f1.tz * ext, s: L + ext }])];
  const road: Surface = { pos: [], uv: [], col: [] }, side: Surface = { pos: [], uv: [], col: [] }, kerbs: THREE.BufferGeometry[] = [], walkways: Path[] = [];
  const at = (q: any, o: number, h: number) => { const x = q.x - q.tz * o, z = q.z + q.tx * o; return [x, Math.max(height(x, z), -12) + h, z]; };
  const weather = (x: number, z: number, edge: number) => { // a tint for the stones here: 1 is clean; lower is damp; greener is mossier
    const n = vnoise(x * 0.011 + seed, z * 0.011), n2 = vnoise(x * 0.035 + 3, z * 0.035 + 7), waste = 1 - claimAt(x, z);
    const damp = 0.84 + 0.16 * smooth(0.2, 0.7, n), moss = Math.min(1, edge * edge * 0.6 + waste * 0.3 * n2 + (n2 > 0.72 ? 0.25 : 0));
    return [damp * (1 - moss * 0.24), damp * (1 - moss * 0.04), damp * (1 - moss * 0.4)]; };
  const tri = (B: any, ps: any, uvs: any, edges: any) => { // one triangle, turned to face up whatever order it came in
    const [a, b, c] = ps, up = (b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0]) < 0; const order = up ? [0, 1, 2] : [0, 2, 1];
    order.forEach((k) => { B.pos.push(...ps[k]); B.uv.push(...uvs[k]); B.col.push(...weather(ps[k][0], ps[k][2], edges[k])); }); };
  const quad = (B: any, q0: any, q1: any, o0: number, o1: number, h: number, tile: number, edgeAt: (o: number) => number = () => 0) => { // a strip between offsets o0 and o1, its texture laid in world units
    const a0 = at(q0, o0, h), a1 = at(q0, o1, h), b0 = at(q1, o0, h), b1 = at(q1, o1, h), u0 = o0 / tile, u1 = o1 / tile, v0 = q0.s / tile, v1 = q1.s / tile, e0 = edgeAt(o0), e1 = edgeAt(o1);
    tri(B, [a0, a1, b0], [[u0, v0], [u1, v0], [u0, v1]], [e0, e1, e0]); tri(B, [a1, b1, b0], [[u1, v0], [u1, v1], [u0, v1]], [e1, e1, e0]); };
  const kerbStone = (x: number, z: number, len: number, ang: number, i: number) => { if (hash(i, seed + 90) > 0.97 - (1 - claimAt(x, z)) * 0.06) return; // the odd stone gone
    const g3 = facet(new THREE.BoxGeometry(Math.max(2, len - 1.2), 5.5, 6), hash(i, seed + 7) > 0.86 ? PAL.darkBeige : hash(i, seed) > 0.5 ? PAL.toupe : PAL.dust, 0.12, i);
    g3.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, Math.max(height(x, z), -12) + 4, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ang, 0)), new THREE.Vector3(1, 1, 1))); kerbs.push(g3); };
  const PAVE_T = 64, paveEdge = (o: number) => 0.1 + 0.3 * Math.max(0, (Math.abs(o) - W - 5) / 31); // small flags; only a little moss, at the outer edge
  const runs: Record<number, Path[]> = { [-1]: [], 1: [] }; let cur: Record<number, Path | null> = { [-1]: null, 1: null }; // the pavements' centre lines, for people to walk along
  const keep = (sd: number, q: any, ok: boolean) => { if (!ok) { cur[sd] = null; return; } if (!cur[sd]) { cur[sd] = []; runs[sd].push(cur[sd]!); } const [x, y, z] = at(q, sd * (W + 20), 6.6); cur[sd]!.push({ x, y, z }); };
  for (let i = 1; i < S.length; i++) {
    const q0 = S[i - 1], q1 = S[i], toKerb = (o: number) => Math.abs(o) / W; // the carriageway in four strips, so moss can gather at the edges
    for (let k = 0; k < 4; k++) quad(road, q0, q1, -W + (k * W) / 2, -W + ((k + 1) * W) / 2, 2.5, 150, toKerb); // chunky setts, about a metre each
    const sm = (q0.s + q1.s) / 2; if (sm < 0 || sm > L) { keep(-1, q0, false); keep(1, q0, false); continue; }
    const mx = (q0.x + q1.x) / 2, mz = (q0.z + q1.z) / 2, len = Math.hypot(q1.x - q0.x, q1.z - q0.z), ux = (q1.x - q0.x) / (len || 1), uz = (q1.z - q0.z) / (len || 1), nx = -uz, nz = ux, ang = -Math.atan2(uz, ux);
    [-1, 1].forEach((sd) => {
      const kx = mx + nx * sd * (W + 3), kz = mz + nz * sd * (W + 3);
      if (!near(kx, kz, W - 1)) for (let k = 0; k < 2; k++) { const off = (k - 0.5) * (len / 2); kerbStone(kx + ux * off, kz + uz * off, len / 2, ang, i * 2 + k + sd * 7); } // edge stones, two to a stretch
      const ok = walks && !near(mx + nx * sd * (W + 20), mz + nz * sd * (W + 20), W + 4);
      if (ok) quad(side, q0, q1, sd * (W + 5), sd * (W + 36), 6.6, PAVE_T, paveEdge);
      if (walks) { keep(sd, q0, ok); if (ok && i === S.length - 1) keep(sd, q1, true); }
    });
  }
  // a rounded end where a street stops: the setts, the kerb and the pavement all carried round in a half circle
  const cap = (q: any, out: any, k0: number) => {
    const tx = q.tx * out, tz = q.tz * out, nx = -q.tz, nz = q.tx, n = 12, R = W, P2 = (r: number, a: number, h: number) => { const dx = tx * Math.cos(a) + nx * Math.sin(a), dz = tz * Math.cos(a) + nz * Math.sin(a), x = q.x + dx * r, z = q.z + dz * r; return [x, Math.max(height(x, z), -12) + h, z]; };
    const wu = (p: any, tile: number) => [p[0] / tile, p[2] / tile], arc = [];
    for (let k = 0; k < n; k++) {
      const a0 = -Math.PI / 2 + (Math.PI * k) / n, a1 = -Math.PI / 2 + (Math.PI * (k + 1)) / n, c = [q.x, Math.max(height(q.x, q.z), -12) + 2.5, q.z];
      // the setts: a fan out to the turning circle's edge, joined to the street by a strip as wide as the road
      const r0 = P2(R, a0, 2.5), r1 = P2(R, a1, 2.5); tri(road, [c, r0, r1], [wu(c, 150), wu(r0, 150), wu(r1, 150)], [0, 1, 1]);
      const am = (a0 + a1) / 2, kp = P2(R + 3, am, 0), kl = (R + 3) * (Math.PI / n), dx = tx * Math.cos(am) + nx * Math.sin(am), dz = tz * Math.cos(am) + nz * Math.sin(am);
      kerbStone(kp[0], kp[2], kl, -Math.atan2(-dx, dz), k0 + k);
      if (walks) { const i0 = P2(R + 5, a0, 6.6), i1 = P2(R + 5, a1, 6.6), o0 = P2(R + 36, a0, 6.6), o1 = P2(R + 36, a1, 6.6);
        tri(side, [i0, o0, i1], [wu(i0, PAVE_T), wu(o0, PAVE_T), wu(i1, PAVE_T)], [0.1, 0.4, 0.1]); tri(side, [o0, o1, i1], [wu(o0, PAVE_T), wu(o1, PAVE_T), wu(i1, PAVE_T)], [0.4, 0.4, 0.1]);
        const w2 = P2(R + 20, a0, 6.6); arc.push({ x: w2[0], y: w2[1], z: w2[2] }); }
    }
    if (walks) { const w2 = P2(R + 20, Math.PI / 2, 6.6); arc.push({ x: w2[0], y: w2[1], z: w2[2] }); walkways.push(arc); }
  };
  if (free0) cap(f0, -1, 500); if (free1) cap(f1, 1, 600);
  walkways.push(...runs[-1].filter((r) => r.length > 1), ...runs[1].filter((r) => r.length > 1));
  const geo = (B: any) => { if (!B.pos.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(B.pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(B.uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(B.col, 3)); g.computeVertexNormals(); return g; };
  return { road: geo(road), side: geo(side), kerbs, walkways };
}
export function buildRoads() {
  // a few tufts of grass between the stones, more out in the waste
  ROADS.forEach((line, li) => { const W = li >= ROADS.length - 3 ? 50 : 44, P = walkPath(line, 60);
    P.forEach((q, i) => { if (hash(i, li + 50) < (claimAt(q.x, q.z) > 0.5 ? 0.92 : 0.8)) return; const o = (hash(i, 61) - 0.5) * 2 * (W - 8), x = q.x - q.tz * o, z = q.z + q.tx * o, s = 0.4 + hash(i, li) * 0.4;
      addPart(new THREE.IcosahedronGeometry(7 * s, 1), PAL.leaf, M(x, Math.max(height(x, z), -12) + 4, z, 1.4, 0.5), i); }); });
  buildNetwork();
}
