/* verticalForest (organism)
   For: a bigger ruin once it's reclaimed: painted walls, and a garden on every balcony.
   Remember: the balconies are on every other window, staggered from floor to floor. */
import * as THREE from "three";
import { hash } from "../../world/random";
import type { Model, RuinSpot } from "../../world/types";
import { addAt, box, mesh } from "../../atoms/mesh";
import { BLOOM } from "../../atoms/paints";
import { PAL } from "../../atoms/palette";
import { greenRoof } from "../../molecules/roofs";
import { framedWindow } from "../../molecules/windows";
import { F, walls } from "./shell";

export function buildVerticalForest(kept: Model, R: RuinSpot, k: number) {
  const H = R.floors * F;
  // reclaimed, the bigger blocks become vertical forests: staggered white balconies on every floor, each one a garden,
  // trees and shrubs spilling over the edges and trailing down the dark facade, warm windows behind
  const LEAF = [PAL.emerald, PAL.moss, PAL.leaf, PAL.shoot, PAL.spring, PAL.gold, PAL.p3];
  const balconies = (g: Model, fw: number, off: number, s: number) => {
    // windows in one even grid per wall, the same on every floor; balconies line up with them
    const n = Math.max(2, Math.floor((fw - 16) / 32)), step = (fw - 28) / (n - 1), bw = Math.min(step * 0.92, 40), z0 = off + 6;
    for (let f = 0; f < R.floors; f++) {
      const y = f * F + 3;
      for (let i = 0; i < n; i++) {
        const x = -fw / 2 + 14 + i * step, h = hash(k * 17 + f * 3 + s, i), z = z0 + 15;
        framedWindow(g, x, y + F * 0.48, z0, 20, 28);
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
  walls(R, kept, balconies);
  // the roof: white like the walls, bushes across it and vines spilling over, and a pair of panels
  greenRoof(kept, R.w + 12, R.d + 12, H + 1, PAL.reclaim, k);
  kept.add(box(16, 26, 3, PAL.cocoa, 0, 13, R.d / 2 + 7.5, { wood: true })); // a timber front door at street level
}
