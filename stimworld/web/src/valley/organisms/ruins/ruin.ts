/* ruin (organism)
   For: one abandoned building, and how it looks once it's reclaimed.
   Remember: both are built at once, and only one is shown. */
import * as THREE from "three";
import { isReclaimed } from "../../world/day";
import { place, places } from "../../world/places";
import { hash, vnoise } from "../../world/random";
import { at, CLAIMS, clear } from "../../world/streets";
import type { Model, RuinSpot, Spot3 } from "../../world/types";
import { bakeInto, flatten } from "../../atoms/merge";
import { addAt, box, mesh } from "../../atoms/mesh";
import { overgrow } from "../../atoms/overgrow";
import { BLOOM, CONCRETE, CROWNS, WOOD } from "../../atoms/paints";
import { col, PAL } from "../../atoms/palette";
import { stringLights } from "../../molecules/fittings";
import { flowerBox } from "../../molecules/flowers";
import { greenRoof } from "../../molecules/roofs";
import { framedWindow } from "../../molecules/windows";
import { farmstead } from "./farmstead";
import { ruins } from "./list";

export function ruin(R: RuinSpot, k: number) {
  if (R.farm) return farmstead(R, k);
  const root = new THREE.Group(), wild = new THREE.Group(), kept = new THREE.Group();
  const F = 46, H = R.floors * F, c0 = CONCRETE[k % 4];
  const collapsed = hash(k, 7) > 0.6, lush = 0.35 + hash(k, 15) * 0.65; // how far nature has got
  // the shell: weathered grey concrete, darker where the rain has run off the roof
  const CHIP = col(PAL.grey78), DAMP = col(PAL.darkTeal);
  root.add(box(R.w, H, R.d, c0, 0, H / 2, 0, { seed: 200 + k, jitter: 0.04, paint: (x: number, y: number, z: number, nx: number, ny: number, nz: number, base: THREE.Color) => { // weathered concrete: damp at the foot, chipped pale at the corners
    if (ny > 0.5) return null; const yw = y + H / 2, side = Math.abs(nx) > 0.5 ? R.d / 2 - Math.abs(z) : R.w / 2 - Math.abs(x);
    if (yw < 10 + vnoise(x * 0.05 + z * 0.05, k) * 12) return base.clone().lerp(DAMP, 0.45); // damp creeping up from the ground
    if (side < 7 && vnoise(yw * 0.08, k + x * 0.01) > 0.45) return base.clone().lerp(CHIP, 0.4); // chipped corner edges
    if (yw > H - 6) return base.clone().multiplyScalar(0.62); // the dark band under the roof edge
    return null; } })); // plain weathered concrete; moss and vines are laid over it (see overgrow). No band on top: it fought the roof for depth and flickered
  for (let f = 1; f < R.floors; f++) root.add(box(R.w + 3, 4, R.d + 3, CONCRETE[(k + f) % 4], 0, f * F, 0, { seed: 204 + f })); // floor slabs show as ledges
  // every wall gets windows, stains, cracks and ivy, so the town looks lived-in-once from any side
  const walls = (fn: any) => { for (let s = 0; s < 4; s++) { const g = new THREE.Group(), fw = s % 2 ? R.d : R.w, off = (s % 2 ? R.w : R.d) / 2; fn(g, fw, off, s); g.rotation.y = (s * Math.PI) / 2; bakeInto(fn.into, g); } };
  const shell = (g: THREE.Group, fw: number, off: number, s: number) => {
    const n = Math.max(2, Math.round(fw / 30)), z = off + 1;
    for (let f = 0; f < R.floors; f++) for (let i = 0; i < n; i++) {
      const wx = -fw / 2 + ((i + 0.5) * fw) / n, wy = f * F + F * 0.55, h = hash(k * 13 + f * 5 + s, i);
      if (s === 0 && f === 0 && Math.abs(wx) < Math.min(26, R.w * 0.22) / 2 + fw / n * 0.3 + 4) continue; // the front door goes here
      g.add(box(fw / n * 0.5, F * 0.42, 3, PAL.charcoal, wx, wy, z)); // empty window
      g.add(box(fw / n * 0.6, 3, 5, PAL.battleshipGrey, wx, wy - F * 0.23, z + 1.5)); // sill
      const drip = col(c0).multiplyScalar(0.7).getStyle(); // rain has run off each sill and stained the wall below it
      [-0.22, 0.05, 0.2].forEach((t, j) => { const len = F * (0.12 + hash(k * 13 + f + s, i * 3 + j) * 0.3); if (hash(i + j, f + s + k) < 0.25) return;
        g.add(box(2 + hash(i, j + f) * 2.5, len, 1, drip, wx + (fw / n) * 0.6 * t, wy - F * 0.25 - len / 2, z + 0.5, { jitter: 0.02, detail: true })); });
    }
    for (let i = 0; i < 2; i++) { const cr = box(2, 16 + hash(k, s * 9 + i + 95) * 22, 1.5, PAL.charcoal, (hash(k, s * 9 + i + 96) - 0.5) * fw * 0.9, H * (0.2 + hash(k, s * 9 + i + 97) * 0.6), z + 0.5); cr.rotation.z = (hash(k, s * 9 + i + 98) - 0.5) * 1.4; g.add(cr); }
  };
  shell.into = root; walls(shell);
  { // a doorway in the middle of the street front, on the ground floor (front faces the street: +z)
    const dw = Math.min(26, R.w * 0.22), dh = F * 0.68, z = R.d / 2;
    root.add(box(dw + 8, dh + 5, 4, PAL.battleshipGrey, 0, (dh + 5) / 2, z + 1)); // a concrete surround
    root.add(box(dw + 12, 3, 10, PAL.battleshipGrey, 0, 1.5, z + 4)); // a worn step
    wild.add(box(dw, dh, 3, PAL.dark, 0, dh / 2, z + 2.6)); // the doorway, dark inside
    [0.3, 0.55, 0.8].forEach((t, j) => { const pl = box(dw + 6, 4, 2, PAL.grey46b, 0, dh * t, z + 4.4, { seed: 470 + j }); pl.rotation.z = (hash(k, j + 140) - 0.5) * 0.5; wild.add(pl); }); // boarded across
    kept.add(box(dw, dh, 3, PAL.mediumBrown, 0, dh / 2, z + 2.6, { wood: true })); // reclaimed: a timber door
    kept.add(box(2.4, 2.4, 2, PAL.tan, dw * 0.3, dh * 0.5, z + 4.4, { metal: true })); // its handle
  }
  const decay = (g: Model, fw: number, off: number, s: number) => {
    const n = Math.max(2, Math.round(fw / 30)), z = off + 1;
    for (let f = 0; f < R.floors; f++) for (let i = 0; i < n; i++) { if (hash(k * 7 + f + s * 3, i + 50) > 0.3) continue; // boarded up
      const wx = -fw / 2 + ((i + 0.5) * fw) / n, wy = f * F + F * 0.55; if (s === 0 && f === 0 && Math.abs(wx) < Math.min(26, R.w * 0.22) / 2 + fw / n * 0.3 + 4) continue; [-0.5, 0.5].forEach((a) => { const pl = box(fw / n * 0.6, 4, 2, PAL.grey46b, wx, wy, z + 2.5, { seed: 410 + i }); pl.rotation.z = a; g.add(pl); }); }
    if (hash(k, s + 90) > 0.45) g.add(box(14 + hash(k, s + 92) * 16, 10 + hash(k, s + 93) * 14, 2, PAL.charcoal, (hash(k, s + 91) - 0.5) * fw * 0.7, H * (0.3 + hash(k, s + 94) * 0.5), z + 0.6)); // a hole punched through
  };
  decay.into = wild; walls(decay);
  overgrow(wild, R.w, H, R.d, lush, k); // moss and vines, cleared away when reclaimed
  for (let hp = 0; hp < 2; hp++) { if (hash(k, hp + 120) > 0.7) continue; // a heap of fallen concrete and plaster against a wall
    const s = Math.floor(hash(k, hp + 121) * 4), ang = (s * Math.PI) / 2, fw = s % 2 ? R.d : R.w, off = (s % 2 ? R.w : R.d) / 2 + 9, u = (hash(k, hp + 122) - 0.5) * fw * 0.6;
    const cx = Math.sin(ang) * off + Math.cos(ang) * u, cz = Math.cos(ang) * off - Math.sin(ang) * u;
    for (let r = 0; r < 7; r++) { const sz = 3 + hash(k + r, hp + 123) * 6, a = hash(r, k + hp) * 6.28, d = hash(k, r + hp * 9) * 14;
      const rb = mesh(new THREE.DodecahedronGeometry(sz, 0), CONCRETE[(k + r) % 4], { seed: 600 + r, jitter: 0.2 }); rb.scale.y = 0.6; rb.position.set(cx + Math.cos(a) * d, sz * 0.35, cz + Math.sin(a) * d); rb.rotation.y = a; wild.add(rb); }
    if (hash(k, hp + 125) > 0.5) { const sl = box(18, 3, 12, CONCRETE[(k + 2) % 4], cx, 3, cz, { jitter: 0.1 }); sl.rotation.set(0.25, ang, 0.1); wild.add(sl); } }
  // (no loose blocks round the base: the ruin is the building itself, overgrown)
  if (R.floors < 2) for (let i = 0; i < R.floors * 3; i++) { const wx = -R.w / 3 + ((i % 3) * R.w) / 3, wy = Math.floor(i / 3) * F + F * 0.55; kept.add(box(R.w * 0.16, F * 0.38, 3, PAL.amber, wx, wy, R.d / 2 + 2.5, { glow: true })); }
  if (R.floors >= 2) {
    // reclaimed, the bigger blocks become vertical forests: staggered white balconies on every floor, each one a garden,
    // trees and shrubs spilling over the edges and trailing down the dark facade, warm windows behind
    const LEAF = [PAL.emerald, PAL.moss, PAL.leaf, PAL.shoot, PAL.spring, PAL.gold, PAL.p3];
    const forest = (g: Model, fw: number, off: number, s: number) => {
      // windows in one even grid per wall, the same on every floor; balconies line up with them
      const n = Math.max(2, Math.floor((fw - 16) / 32)), step = (fw - 28) / (n - 1), bw = Math.min(step * 0.92, 40), z0 = off + 6;
      for (let f = 0; f < R.floors; f++) {
        const y = f * F + 3;
        for (let i = 0; i < n; i++) {
          const x = -fw / 2 + 14 + i * step, h = hash(k * 17 + f * 3 + s, i), z = z0 + 15;
          framedWindow(g, x, y + F * 0.48, z0, 20, 28, h > 0.8);
          if ((i + f + s) % 2) continue; // balconies on alternate windows, staggered floor to floor
          g.add(box(bw, 6, 30, PAL.dullOrange, x, y, z, { seed: 500 + i, jitter: 0.05, wood: true })); // a timber deck, cantilevered well out
          [6, 12].forEach((ry) => { g.add(box(bw, 3, 2, PAL.sepia, x, y + ry, z + 14, { wood: true, detail: ry === 6 })); [-1, 1].forEach((sd) => g.add(box(2, 3, 28, PAL.sepia, x + sd * (bw / 2 - 1), y + ry, z, { wood: true, detail: true }))); });
          const np = Math.max(1, Math.floor(bw / 12));
          for (let r2 = 0; r2 <= np; r2++) g.add(box(2, 12, 2, PAL.sepia, x - bw / 2 + 1 + (r2 * (bw - 2)) / np, y + 6, z + 14, { detail: true }));
          [-1, 1].forEach((sd) => { for (let r2 = 0; r2 < 3; r2++) g.add(box(2, 12, 2, PAL.sepia, x + sd * (bw / 2 - 1), y + 6, z - 14 + r2 * 9.5, { detail: true })); });
          // small planter boxes hooked over the outside of the front rail, plants on top and a few trailing down
          [-0.24, 0.24].forEach((t, j) => { const hx = x + bw * t, pw = Math.max(8, bw * 0.34), pz = z + 17.5;
            [-1, 1].forEach((sd) => g.add(box(1.4, 6, 4.4, PAL.darkGreyBlue, hx + sd * pw * 0.35, y + 11, z + 15.8, { detail: true }))); // hooks over the rail
            g.add(box(pw, 6, 6, PAL.sepia, hx, y + 8, pz, { wood: true, jitter: 0.05 }));
            for (let q = 0; q < 3; q++) addAt(g, mesh(new THREE.IcosahedronGeometry(2.8 + hash(q, i + j) * 1.4, 0), LEAF[(i + j + q + f) % 5], { jitter: 0.2 }), hx + (q - 1) * pw * 0.3, y + 12, pz).scale.y = 0.8;
            for (let v = 0; v < 2; v++) g.add(box(1.4, 6 + hash(v, i + j + f) * 8, 1.4, LEAF[(v + j + 1) % 5], hx + (v ? 1 : -1) * pw * 0.28, y + 3 - hash(v, i) * 3, pz + 3, { jitter: 0.2, detail: true }));
            if (hash(j, f + i + 77) > 0.45) addAt(g, mesh(new THREE.IcosahedronGeometry(1.6, 0), BLOOM[(j + f + k) % BLOOM.length], { jitter: 0 }), hx + 2, y + 14, pz + 1); });
          if (h > 0.5) g.add(box(10, 8, 10, PAL.sepia, x + bw * 0.25, y + 7, z - 6, { wood: true })); // a little bench to sit out on
        }
      }
    };
    // repainted: a glacial-green skin over the old concrete, a shade darker at the roofline, timber bands at each floor
    kept.add(box(R.w + 12, H + 2, R.d + 12, PAL.reclaim, 0, H / 2, 0, { seed: 495 + k, jitter: 0.02 }));
    kept.add(box(R.w + 14, 6, R.d + 14, PAL.reclaim2, 0, H, 0));
    for (let f = 1; f < R.floors; f++) kept.add(box(R.w + 14, 4, R.d + 14, PAL.dullOrange, 0, f * F + 2, 0)); // timber floor bands, as on the clinic
    forest.into = kept; walls(forest);
    // the roof: white like the walls, bushes across it and vines spilling over, and a pair of panels
    greenRoof(kept, R.w + 12, R.d + 12, H + 1, PAL.reclaim, k);
    kept.add(box(16, 26, 3, PAL.cocoa, 0, 13, R.d / 2 + 7.5, { wood: true })); // a timber front door at street level
  } else {
    // reclaimed: timber cladding, a garden roof, solar panels and planters
    kept.add(box(R.w + 10, H + 1, R.d + 10, WOOD[k % 3], 0, H / 2, 0, { seed: 300 + k, jitter: 0.04, wood: true })); // the frame inside the boards
    const boards = (g: Model, fw: number, off: number) => { for (let y = 3; y < H; y += 6) g.add(box(fw + 14, 5.4, 2, WOOD[(k + Math.round(y / 6)) % 3], 0, y, off + 6 + ((y / 6) % 2) * 0.6, { seed: 310 + y, jitter: 0.08, wood: true }));
      [-1, 1].forEach((sd) => g.add(box(4, H, 4, PAL.milkChocolate, sd * (fw / 2 + 6), H / 2, off + 7, { wood: true }))); }; // long boards, lapped, with corner boards
    boards.into = kept; walls(boards);
    [-1, 1].forEach((sd) => framedWindow(kept, sd * R.w * 0.3, F * 0.55, R.d / 2 + 7.6, 18, 22, false)); // a window either side of the door
    greenRoof(kept, R.w + 12, R.d + 12, H + 1, WOOD[k % 3], k);
    for (let i = 0; i < 4; i++) addAt(kept, mesh(new THREE.IcosahedronGeometry(10, 1), i % 2 ? PAL.leaf : PAL.plum, { seed: 330 + i }), -R.w / 2 + 14 + (i * (R.w - 28)) / 3, 10, R.d / 2 + 16);
    // homely touches: a painted door, flower boxes under the windows, string lights along the roof
    kept.add(box(16, 26, 3, PAL.cocoa, 0, 13, R.d / 2 + 8.5, { wood: true })); // a timber door
    [-1, 1].forEach((sd, i) => flowerBox(kept, 22, sd * R.w * 0.3, F * 0.55 - 19, R.d / 2 + 11, k * 7 + i));
    stringLights(kept, -R.w / 2, R.w / 2, H + 2, R.d / 2 + 6);
  }
  // a green yard: lawn, two young trees and a hedge
  kept.add(box(R.w + 70, 2, R.d + 70, PAL.emerald, 0, 1, 0, { seed: 340 + k, jitter: 0.2 }));
  [[-1, -1], [1, 1]].forEach(([a, b], i) => { const tx = a * (R.w / 2 + 22), tz = b * (R.d / 2 - 6);
    kept.add(box(5, 22, 5, PAL.cocoa, tx, 11, tz));
    addAt(kept, mesh(new THREE.IcosahedronGeometry(18, 1), CROWNS[(k + i) % 3][0], { seed: 350 + i }), tx, 34, tz);
    addAt(kept, mesh(new THREE.IcosahedronGeometry(11, 1), CROWNS[(k + i) % 3][2], { seed: 355 + i }), tx + 6, 46, tz + 3); });
  kept.add(box(R.w * 0.9, 12, 10, PAL.moss, 0, 6, -R.d / 2 - 20, { seed: 360 + k, jitter: 0.25 }));
  flatten(root); flatten(wild); flatten(kept);
  root.add(wild, kept);
  if (R.model) return { root, wild, kept }; // a showcase copy (see the editor): just the model
  root.rotation.y = Math.atan2(R.face[0], R.face[1]); // the front faces the street
  at(root, R.x, R.z, -2);
  const rec: any = { R, root, wild, kept, k: isReclaimed(R) ? 1 : 0, claim: [R.x, R.z, 190] as Spot3 };
  rec.was = rec.k === 1;
  if (rec.was) CLAIMS.push(rec.claim);
  ruins.push(rec);
  clear(R.x, R.z, R.r);
  place("ruin:" + k, root, { kind: "", title: R.label, body: () => [], note: "" });
  places["ruin:" + k].ruin = rec;
  return rec;
}
