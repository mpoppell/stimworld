/* flowers (molecule)
   For: flowers, flower boxes and hanging ivy.
   Remember: the ivy is for old walls and for greened ones. */
import * as THREE from "three";
import { hash } from "../world/random";
import type { Model } from "../world/types";
import { addAt, box, mesh } from "../atoms/mesh";
import { BLOOM, FLOWERS } from "../atoms/paints";
import { PAL } from "../atoms/palette";

/** A scatter of small blossoms over the top of a bush. */
export function flowers(g: Model, x: number, y: number, z: number, r: number, seed: number) {
  for (let i = 0; i < 3 + Math.floor(hash(seed, 1) * 4); i++) { const a = hash(seed, i + 2) * Math.PI * 2, rr = r * (0.2 + hash(seed, i + 9) * 0.6);
    addAt(g, mesh(new THREE.IcosahedronGeometry(2.2 + hash(seed, i) * 1.4, 0), BLOOM[(seed + i) % BLOOM.length], { jitter: 0 }), x + Math.cos(a) * rr, y + hash(seed, i + 4) * 3, z + Math.sin(a) * rr); }
}
export function flowerBox(g: Model, w: number, x: number, y: number, z: number, seed: number) {
  g.add(box(w, 6, 8, PAL.sepia, x, y, z, { seed }));
  for (let i = 0; i < 4; i++) addAt(g, mesh(new THREE.IcosahedronGeometry(3.6, 0), FLOWERS[(seed + i) % 5], { seed: seed + i, jitter: 0 }), x - w / 2 + 4 + (i * (w - 8)) / 3, y + 5, z);
}
