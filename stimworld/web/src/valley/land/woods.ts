/* woods (land)
   For: spreading the trees over the valley.
   Remember: nothing is planted on a spot that's been cleared. */
import * as THREE from "three";
import { height, riverDist } from "../world/hills";
import { hash, vnoise } from "../world/random";
import { claimAt, KEEP_CLEAR, roadDist } from "../world/streets";
import { addPart, M } from "../atoms/merge";
import { DRY, WILD } from "../atoms/paints";
import { bush, deadTree, tree } from "../molecules/tree";

export function scatterTrees() {
  let k = 0;
  for (let i = 0; i < 14000; i++) {
    const x = (hash(i, 31) - 0.5) * 7600, z = -3600 + hash(i, 32) * 5400;
    const dR = riverDist(x, z), y = height(x, z);
    if (dR < 16 || y > 420) continue;
    if (KEEP_CLEAR.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue;
    const road = Math.abs(x) < 4000 ? roadDist(x, z) : 1e4;
    if (road < 82) continue; // nothing grows in the road or on the sidewalk
    const c = claimAt(x, z), n = vnoise(x * 0.004, z * 0.004), s = 0.75 + hash(i, 34) * 0.65, r = hash(i, 33);
    if (c > 0.5) { if (r < (road < 90 ? 0.1 : 0.3)) (hash(i, 35) > 0.7 ? bush : tree)(x, z, s, k++); }
    else if (c > 0.25) { if (r < 0.06) bush(x, z, s * 0.8, k++); }
    else if (y > 140) { // woods on the hills that ring the valley
      if (n > 0.5 ? r < 0.09 : r < 0.012) tree(x, z, s * 1.2, k++, WILD[k % 3]);
    }
    else if (road > 260 && (n > 0.66 ? r < 0.035 : r < 0.004)) tree(x, z, s, k++, WILD[k % 3]); // wild trees on the open ground
    else if (dR < 70 ? r < 0.05 : n > 0.6 ? r < 0.05 : r < 0.01) { // bushes and weeds, and the odd dead tree in town
      if (hash(i, 36) > 0.88) deadTree(x, z, s, k++);
      else { const cc = DRY[k % 2]; addPart(new THREE.IcosahedronGeometry(10 * s, 1), cc[0], M(x, y + 5 * s, z, 1.3, 0.6), k); addPart(new THREE.IcosahedronGeometry(6 * s, 1), cc[2], M(x + 5 * s, y + 9 * s, z + 3 * s, 1, 0.8), k + 1); k += 2; }
    }
  }
}
