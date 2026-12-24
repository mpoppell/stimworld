/* reclaimed (organism)
   For: a ruin once it's reclaimed: its door, its new walls and its green yard.
   Remember: a small one is clad in timber here. A bigger one is a verticalForest. */
import * as THREE from "three";
import type { Model, RuinSpot } from "../../world/types";
import { addAt, box, mesh } from "../../atoms/mesh";
import { CROWNS, WOOD } from "../../atoms/paints";
import { PAL } from "../../atoms/palette";
import { stringLights } from "../../molecules/fittings";
import { flowerBox } from "../../molecules/flowers";
import { greenRoof } from "../../molecules/roofs";
import { framedWindow } from "../../molecules/windows";
import { doorOf, F, walls } from "./shell";
import { buildVerticalForest } from "./verticalForest";

function buildTimber(kept: Model, R: RuinSpot, k: number) {
  const H = R.floors * F;
  // reclaimed: timber cladding, a garden roof, solar panels and planters
  kept.add(box(R.w + 10, H + 1, R.d + 10, WOOD[k % 3], 0, H / 2, 0, { seed: 300 + k, jitter: 0.04, wood: true })); // the frame inside the boards
  const boards = (g: Model, fw: number, off: number) => { for (let y = 3; y < H; y += 6) g.add(box(fw + 14, 5.4, 2, WOOD[(k + Math.round(y / 6)) % 3], 0, y, off + 6 + ((y / 6) % 2) * 0.6, { seed: 310 + y, jitter: 0.08, wood: true }));
    [-1, 1].forEach((sd) => g.add(box(4, H, 4, PAL.milkChocolate, sd * (fw / 2 + 6), H / 2, off + 7, { wood: true }))); }; // long boards, lapped, with corner boards
  walls(R, kept, boards);
  [-1, 1].forEach((sd) => framedWindow(kept, sd * R.w * 0.3, F * 0.55, R.d / 2 + 7.6, 18, 22)); // a window either side of the door
  greenRoof(kept, R.w + 12, R.d + 12, H + 1, WOOD[k % 3], k);
  for (let i = 0; i < 4; i++) addAt(kept, mesh(new THREE.IcosahedronGeometry(10, 1), i % 2 ? PAL.leaf : PAL.plum, { seed: 330 + i }), -R.w / 2 + 14 + (i * (R.w - 28)) / 3, 10, R.d / 2 + 16);
  // homely touches: a painted door, flower boxes under the windows, string lights along the roof
  kept.add(box(16, 26, 3, PAL.cocoa, 0, 13, R.d / 2 + 8.5, { wood: true })); // a timber door
  [-1, 1].forEach((sd, i) => flowerBox(kept, 22, sd * R.w * 0.3, F * 0.55 - 19, R.d / 2 + 11, k * 7 + i));
  stringLights(kept, -R.w / 2, R.w / 2, H + 2, R.d / 2 + 6);
}
export function buildReclaimed(kept: Model, R: RuinSpot, k: number) {
  const { dw, dh } = doorOf(R), front = R.d / 2;
  kept.add(box(dw, dh, 3, PAL.mediumBrown, 0, dh / 2, front + 2.6, { wood: true })); // reclaimed: a timber door
  kept.add(box(2.4, 2.4, 2, PAL.tan, dw * 0.3, dh * 0.5, front + 4.4, { metal: true })); // its handle
  if (R.floors < 2) for (let i = 0; i < R.floors * 3; i++) { const wx = -R.w / 3 + ((i % 3) * R.w) / 3, wy = Math.floor(i / 3) * F + F * 0.55; kept.add(box(R.w * 0.16, F * 0.38, 3, PAL.amber, wx, wy, R.d / 2 + 2.5, { glow: true })); }
  if (R.floors >= 2) buildVerticalForest(kept, R, k); else buildTimber(kept, R, k);
  // a green yard: lawn, two young trees and a hedge
  kept.add(box(R.w + 70, 2, R.d + 70, PAL.emerald, 0, 1, 0, { seed: 340 + k, jitter: 0.2 }));
  [[-1, -1], [1, 1]].forEach(([a, b], i) => { const tx = a * (R.w / 2 + 22), tz = b * (R.d / 2 - 6);
    kept.add(box(5, 22, 5, PAL.cocoa, tx, 11, tz));
    addAt(kept, mesh(new THREE.IcosahedronGeometry(18, 1), CROWNS[(k + i) % 3][0], { seed: 350 + i }), tx, 34, tz);
    addAt(kept, mesh(new THREE.IcosahedronGeometry(11, 1), CROWNS[(k + i) % 3][2], { seed: 355 + i }), tx + 6, 46, tz + 3); });
  kept.add(box(R.w * 0.9, 12, 10, PAL.moss, 0, 6, -R.d / 2 - 20, { seed: 360 + k, jitter: 0.25 }));
}
