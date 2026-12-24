/* roofs (molecule)
   For: the garden roof and the plain gable.
   Remember: a garden roof brings its own plants. */
import * as THREE from "three";
import { hash } from "../world/random";
import type { Model } from "../world/types";
import { addAt, box, mesh } from "../atoms/mesh";
import { PAL } from "../atoms/palette";

/** A reclaimed roof: a slab the colour of the walls, solar panels on the back half, tidy raised vegetable beds in rows on the
    front half (never on the panels), and vines spilling over every edge. */
export function greenRoof(g: Model, w: number, d: number, y: number, wall: string, k: number) {
  g.add(box(w + 4, 12, d + 4, wall, 0, y + 6, 0, { seed: 560 + k, jitter: 0.01 })); y += 6;
  const VINE = [PAL.emerald, PAL.moss, PAL.leaf, PAL.shoot];
  // solar: a pair of panels on the back half of the roof
  for (let i = 0; i < 2; i++) { const pv = box(w * 0.28, 3, d * 0.3, PAL.deepTeal, -w * 0.3 + i * w * 0.32, y + 14, -d * 0.22, { jitter: 0.05 }); pv.rotation.x = -0.4; g.add(pv); } // panels left and centre; the tank takes the right corner
  // veg beds: timber-edged, soil-topped, planted in straight rows, each bed its own crop
  const CROPS: [string, number][] = [[PAL.emerald, 6], [PAL.shoot, 6.5], [PAL.raspberry, 3.6], [PAL.dullOrange, 7], [PAL.leaf, 5.5], [PAL.dullGreen, 6]];
  const cols = Math.max(2, Math.floor(w / 34)), bw = (w * 0.86) / cols - 8, rows = d > 70 ? 2 : 1, bd = (d * 0.4) / rows - 6;
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const bx = -w * 0.43 + (c + 0.5) * (w * 0.86) / cols, bz = d * 0.06 + (r + 0.5) * (d * 0.4) / rows, crop = CROPS[(k + c * 2 + r) % CROPS.length];
    g.add(box(bw, 14, bd, PAL.sepia, bx, y + 7, bz, { jitter: 0.04 })); g.add(box(bw + 2, 2, bd + 2, PAL.milkChocolate, bx, y + 14, bz)); g.add(box(bw - 3, 2, bd - 3, PAL.camoGreen, bx, y + 14.5, bz)); // a deep planter box
    const nu = Math.max(1, Math.floor(bw / 14)), nv = Math.max(1, Math.floor(bd / 14));
    for (let u = 0; u < nu; u++) for (let v = 0; v < nv; v++) { const px = bx - bw / 2 + (u + 0.5) * (bw / nu), pz = bz - bd / 2 + (v + 0.5) * (bd / nv);
      if (crop[0] === PAL.raspberry) { addAt(g, mesh(new THREE.IcosahedronGeometry(6, 0), PAL.emerald, { jitter: 0.2 }), px, y + 21, pz).scale.y = 1.3; for (let f2 = 0; f2 < 3; f2++) addAt(g, mesh(new THREE.IcosahedronGeometry(crop[1], 0), crop[0], { jitter: 0 }), px + Math.cos(f2 * 2.1) * 5, y + 20 + f2 * 2, pz + Math.sin(f2 * 2.1) * 5); } // tomatoes on their plants
      else addAt(g, mesh(new THREE.IcosahedronGeometry(crop[1], 0), crop[0], { jitter: 0.15 }), px, y + 15 + crop[1] * 0.55, pz).scale.y = crop[0] === PAL.dullOrange ? 0.8 : 1.2; } }
  // a rainwater tank on short legs in one back corner
  { const tx = w * 0.36, tz = -d * 0.36, tank = mesh(new THREE.CylinderGeometry(13, 13, 26, 12), PAL.reclaim2, { seed: 595 + k, jitter: 0.04 }); tank.position.set(tx, y + 23, tz); g.add(tank);
    addAt(g, mesh(new THREE.CylinderGeometry(14, 14, 3, 12), PAL.slate, { jitter: 0 }), tx, y + 37, tz); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => g.add(box(2.5, 10, 2.5, PAL.slate, tx + a * 8, y + 5, tz + b * 8)));
    for (let r2 = 0; r2 < 3; r2++) addAt(g, mesh(new THREE.TorusGeometry(13.4, 0.9, 4, 16), PAL.slate, { jitter: 0 }), tx, y + 14 + r2 * 9, tz).rotation.x = Math.PI / 2; }
  [[0, 1, w], [0, -1, w], [1, 0, d], [-1, 0, d]].forEach(([sx, sz, L], e) => { // vines over each edge
    for (let i = 0; i < Math.round(L / 16); i++) { if (hash(k * 5 + e, i + 580) < 0.35) continue;
      const t = -L / 2 + 8 + i * 16 + (hash(k, i + e) - 0.5) * 6, len = 14 + hash(k + e, i + 581) * 46;
      const vx = sx ? sx * (w / 2 + 3.5) : t, vz = sz ? sz * (d / 2 + 3.5) : t;
      g.add(box(sx ? 3 : 6, len, sx ? 6 : 3, VINE[(i + e) % 4], vx, y + 4 - len / 2, vz, { seed: 585 + i, jitter: 0.2 }));
      addAt(g, mesh(new THREE.IcosahedronGeometry(5 + hash(i, e + k) * 3, 1), VINE[(i + e + 1) % 4], { seed: 590 + i }), vx, y + 6, vz);
    } });
}

/** A farm gone wild: a grey timber farmhouse and barn with holes in the roof, a rust-streaked silo, fields gone to seed.
    Reclaimed, the barn is painted, the roofs are mended and the fields come up in rows of green and gold. */
export function gable(g: Model, w: number, d: number, y: number, color: string, seed: number, sag = 0) {
  const a = 0.6, half = w * 0.58;
  [-1, 1].forEach((side) => { const r = box(half, 4, d + 12, color, side * w * 0.24, y + w * 0.16, 0, { seed: seed + side, jitter: 0.12 }); r.rotation.z = -side * a + (side > 0 ? sag : 0); g.add(r); });
}
