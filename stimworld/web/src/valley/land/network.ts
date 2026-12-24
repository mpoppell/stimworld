/* network (land)
   For: the town's streets as one joined surface.
   Remember: it's worked out on a grid, so corners round off by themselves. */
import * as THREE from "three";
import { height } from "../world/hills";
import { hash, smooth } from "../world/random";
import { renderer, scene } from "../world/renderer";
import { ROADS } from "../world/streets";
import type { Spot } from "../world/types";
import { LOOK, looks } from "../atoms/looks";
import { LIT, TOON } from "../atoms/materials";
import { facet } from "../atoms/mesh";
import { col, PAL } from "../atoms/palette";
import { NET, NET_INF, NETL, NETT } from "../atoms/stone";
import { linkPaves, PAVE } from "./pavements";

function netDT1(f: any, n: number, d: any, v: any, z: any) { // Felzenszwalb's 1D distance transform (squared distances)
  let k = 0; v[0] = 0; z[0] = -NET_INF; z[1] = NET_INF;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = NET_INF;
  }
  k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
}
function netEDT(seed: any, nx: number, nz: number) { // seed: 1 where a cell is a source. Returns the distance in cells to the nearest source
  const g = new Float64Array(nx * nz), m = Math.max(nx, nz), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
  for (let i = 0; i < g.length; i++) g[i] = seed[i] ? 0 : NET_INF;
  for (let x = 0; x < nx; x++) { for (let y = 0; y < nz; y++) f[y] = g[y * nx + x]; netDT1(f, nz, d, v, z); for (let y = 0; y < nz; y++) g[y * nx + x] = d[y]; }
  for (let y = 0; y < nz; y++) { for (let x = 0; x < nx; x++) f[x] = g[y * nx + x]; netDT1(f, nx, d, v, z); for (let x = 0; x < nx; x++) g[y * nx + x] = Math.sqrt(d[x]); }
  return g;
}
// marching squares: the field's contour at one value, joined into lines (open, or closed round a block)
function netContour(S: Float32Array, nx: number, nz: number, x0: number, z0: number, cell: number, iso: number) {
  const segs: any[] = [], ends = new Map(), key = (a: number, b: number) => (a < b ? a + "_" + b : b + "_" + a); // a crossing is keyed by the grid edge it lies on
  const P = (i: number, j: number) => { const a = S[i], b = S[j], t = (iso - a) / (b - a || 1e-6); return [x0 + ((i % nx) + ((j % nx) - (i % nx)) * t) * cell, z0 + (Math.floor(i / nx) + (Math.floor(j / nx) - Math.floor(i / nx)) * t) * cell]; };
  for (let y = 0; y < nz - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const a = y * nx + x, b = a + 1, c = a + nx + 1, d = a + nx;
    const k = (S[a] > iso ? 1 : 0) | (S[b] > iso ? 2 : 0) | (S[c] > iso ? 4 : 0) | (S[d] > iso ? 8 : 0); if (k === 0 || k === 15) continue;
    const E = [[a, b], [b, c], [d, c], [a, d]], pairs = { 1: [[0, 3]], 2: [[0, 1]], 3: [[1, 3]], 4: [[1, 2]], 5: [[0, 1], [2, 3]], 6: [[0, 2]], 7: [[2, 3]], 8: [[2, 3]], 9: [[0, 2]], 10: [[0, 3], [1, 2]], 11: [[1, 2]], 12: [[1, 3]], 13: [[0, 1]], 14: [[0, 3]] }[k];
    pairs!.forEach(([p, q]) => { const ka = key(...(E[p] as Spot)), kb = key(...(E[q] as Spot)), i = segs.length; segs.push({ ka, kb, pa: P(...(E[p] as Spot)), pb: P(...(E[q] as Spot)), used: false });
      (ends.get(ka) || ends.set(ka, []).get(ka)).push(i); (ends.get(kb) || ends.set(kb, []).get(kb)).push(i); });
  }
  const lines: any[] = [];
  segs.forEach((s0, i0) => { if (s0.used) return; s0.used = true; const line = [s0.pa, s0.pb];
    for (const dir of [1, -1]) { let k = dir > 0 ? s0.kb : s0.ka;
      for (;;) { const nxt = (ends.get(k) || []).find((j: any) => !segs[j].used); if (nxt === undefined) break; const s = segs[nxt]; s.used = true;
        const fwd = s.ka === k; k = fwd ? s.kb : s.ka; if (dir > 0) line.push(fwd ? s.pb : s.pa); else line.unshift(fwd ? s.pb : s.pa); } }
    lines.push(line); });
  return lines;
}
/** Build (or rebuild) the whole street network from the town's streets and the roads you've built (NET.player:
    a list of paths). Highways (the last three town roads) are a little wider and have no pavements. */
export function buildNetwork() {
  const cell = NET.cell, lines = [...ROADS.map((pts, li) => ({ pts, W: li >= ROADS.length - 3 ? 50 : 44, walk: li < ROADS.length - 3 })), ...NET.player.map((pts: any) => ({ pts, W: 44, walk: true }))];
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; lines.forEach((l) => l.pts.forEach(([x, z]: any) => { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }));
  x0 = Math.floor((x0 - 140) / cell) * cell; z0 = Math.floor((z0 - 140) / cell) * cell; const nx = Math.ceil((x1 + 140 - x0) / cell) + 1, nz = Math.ceil((z1 + 140 - z0) / cell) + 1, N = nx * nz;
  // centre lines into two grids: walkable streets (44 wide each way, with pavements) and the highways (50, without)
  const A = new Uint8Array(N), B = new Uint8Array(N);
  lines.forEach((l) => { const G = l.walk ? A : B; for (let i = 1; i < l.pts.length; i++) { const [ax, az] = l.pts[i - 1], [bx, bz] = l.pts[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / (cell * 0.5));
    for (let j = 0; j <= n; j++) { const gx = Math.round((ax + ((bx - ax) * j) / n - x0) / cell), gz = Math.round((az + ((bz - az) * j) / n - z0) / cell); if (gx >= 0 && gz >= 0 && gx < nx && gz < nz) G[gz * nx + gx] = 1; } } });
  const dA = netEDT(A, nx, nz), dB = netEDT(B, nx, nz), e = new Float32Array(N), walk = new Uint8Array(N), R = NET.R;
  for (let i = 0; i < N; i++) { const a = dA[i] * cell - 44, b = dB[i] * cell - 50; e[i] = Math.min(a, b); walk[i] = a < 46 && a <= b + 30 ? 1 : 0; }
  // a fillet in every inside corner: close the road shape by R (grow it by R, then shrink it back by R)
  const out = new Uint8Array(N); for (let i = 0; i < N; i++) out[i] = e[i] > R ? 1 : 0;
  const d2 = netEDT(out, nx, nz), S = new Float32Array(N); for (let i = 0; i < N; i++) S[i] = R - d2[i] * cell; // S: distance from the kerb line, negative on the road
  // the field as a texture for the surface (half-unit steps), and the box it covers
  const px = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { px[i * 4] = Math.max(0, Math.min(255, Math.round(S[i] * 2 + 128))); px[i * 4 + 1] = walk[i] * 255; px[i * 4 + 3] = 255; }
  if (NET.tex) NET.tex.dispose();
  NET.tex = new THREE.DataTexture(px, nx, nz, THREE.RGBAFormat); NET.tex.magFilter = NET.tex.minFilter = THREE.LinearFilter; NET.tex.needsUpdate = true; NET.uTex.value = NET.tex;
  NET.box.set(x0 - cell / 2, z0 - cell / 2, nx * cell, nz * cell); 
  // the draped surface: a grid of 8-unit cells wherever the field has road or pavement, lifted onto the ground (pavements a step higher)
  const step = 2, vx = Math.ceil(nx / step), vz = Math.ceil(nz / step), idx = new Int32Array(vx * vz).fill(-1), pos: any[] = [], uv: any[] = [], tri = [];
  const Sat = (gx: number, gz: number) => S[Math.min(nz - 1, gz * step) * nx + Math.min(nx - 1, gx * step)], Wat = (gx: number, gz: number) => walk[Math.min(nz - 1, gz * step) * nx + Math.min(nx - 1, gx * step)];
  const vert = (gx: number, gz: number) => { const k = gz * vx + gx; if (idx[k] >= 0) return idx[k]; const x = x0 + gx * step * cell, z = z0 + gz * step * cell, s = Sat(gx, gz);
    const y = Math.max(height(x, z), -12) + 2.6 + 4 * smooth(0.5, 7, s) * Wat(gx, gz); idx[k] = pos.length / 3; pos.push(x, y, z); uv.push(0, 0); return idx[k]; };
  for (let gz = 0; gz < vz - 1; gz++) for (let gx = 0; gx < vx - 1; gx++) {
    if (Math.min(Sat(gx, gz), Sat(gx + 1, gz), Sat(gx, gz + 1), Sat(gx + 1, gz + 1)) > 38) continue;
    const a = vert(gx, gz), b = vert(gx + 1, gz), c = vert(gx + 1, gz + 1), d = vert(gx, gz + 1); tri.push(a, d, b, b, d, c); // wound to face up
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(tri); g.computeVertexNormals();
  if (NET.mesh) { scene.remove(NET.mesh); NET.mesh.geometry.dispose(); }
  let mat = NETL; try { if (looks[LOOK].toon) mat = NETT; } catch (err) {} // (the looks aren't set up yet on the first build)
  NET.mesh = new THREE.Mesh(g, mat); NET.mesh.receiveShadow = true; NET.mesh.userData.asset = "roads"; scene.add(NET.mesh);
  // kerb stones along the kerb line, in the road's own Pennant greys, as instances of one stone
  const kerbLines = netContour(S, nx, nz, x0, z0, cell, 3), stones: any[] = [];
  kerbLines.forEach((L) => { let st = 0, acc = 0; for (let i = 1; i < L.length; i++) { acc += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); if (acc < 11 && i < L.length - 1) continue;
    const [sx, sz] = L[st], [bx, bz] = L[i], len = Math.hypot(bx - sx, bz - sz); if (len > 2) stones.push([(sx + bx) / 2, (sz + bz) / 2, len, -Math.atan2(bz - sz, bx - sx)]); st = i; acc = 0; } }); // a stone from where the last ended
  if (NET.kerbs) { scene.remove(NET.kerbs); }
  let kmat: THREE.Material = LIT; try { if (looks[LOOK].toon) kmat = TOON; } catch (err) {}
  const KG = facet(new THREE.BoxGeometry(1, 5.5, 6), PAL.pureWhite, 0.12, 5), km = new THREE.InstancedMesh(KG, kmat, Math.max(1, stones.length)), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  const KERB = [PAL.blueGrey, PAL.metallicBlue, PAL.grey46, PAL.greyBrown].map(col);
  stones.forEach(([x, z, len, ang], i) => { M4.compose(new THREE.Vector3(x, Math.max(height(x, z), -12) + 4.2, z), Q.setFromAxisAngle(Y, ang), new THREE.Vector3(Math.max(1, len - 1.1), 1, 1)); km.setMatrixAt(i, M4);
    km.setColorAt(i, KERB[hash(i, 91) > 0.88 ? 3 : Math.floor(hash(i, 92) * 3)]); });
  km.count = stones.length; km.instanceMatrix.needsUpdate = true; if (km.instanceColor) km.instanceColor!.needsUpdate = true;
  KG.boundingBox! = new THREE.Box3(new THREE.Vector3(x0, -50, z0), new THREE.Vector3(x0 + nx * cell, 400, z0 + nz * cell)); KG.boundingSphere = KG.boundingBox!.getBoundingSphere(new THREE.Sphere());
  km.castShadow = km.receiveShadow = true; km.userData.asset = "roads"; NET.kerbs = km; scene.add(km);
  // walkways: the middle of every pavement, cut into short runs so walkers can switch at junctions and cross the road
  const W2 = new Float32Array(N); for (let i = 0; i < N; i++) W2[i] = walk[i] ? S[i] : 99;
  const runs: any[] = [];
  netContour(W2, nx, nz, x0, z0, cell, 21).forEach((L) => { let run: any[] = [];
    L.forEach(([x, z]: any, i: any) => { run.push({ x, y: Math.max(height(x, z), -12) + 6.6, z }); if (run.length >= 60 || i === L.length - 1) { if (run.length > 2) runs.push(run); run = [run[run.length - 1]]; } }); });
  PAVE.town = runs; PAVE.city = []; linkPaves();
  renderer.shadowMap.needsUpdate = true;
}
