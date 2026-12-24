/* pergola (organism)
   For: the first meeting place: a log pergola under a vine.
   Remember: its bench and table are logs too. */
import * as THREE from "three";
import { hash } from "../../world/random";
import { mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { BARK, MOSS, type Kit } from "./kit";

export function buildPergola({ add, sid, log, beam, vine, logBench, meadow, rock, path }: Kit) {
  const W = 34, D = 26, H = 44;
  [[-W, -D], [W, -D], [-W, D], [W, D]].forEach(([x, z], k) => { log(3.2, H, x, z, k); if (k % 2 === 0) vine(x, z, H, 40 + k); });
  beam(-W - 6, -D, W + 6, -D, H, 2.6, 1); beam(-W - 6, D, W + 6, D, H, 2.6, 2);
  for (let i = 0; i < 7; i++) beam(-W + (i * 2 * W) / 6, -D - 8, -W + (i * 2 * W) / 6, D + 8, H + 4.5, 1.5, i);
  for (let i = 0; i < 14; i++) add(mesh(new THREE.IcosahedronGeometry(6 + hash(i, 61) * 4, 0), hash(i, 62) > 0.5 ? PAL.leaf : MOSS, { seed: sid(), jitter: 0.35 }), (hash(i, 63) - 0.5) * W * 2, H + 7, (hash(i, 64) - 0.5) * D * 2).scale.y = 0.55;
  logBench(0, -D + 6, 0, 44, 1);
  add(mesh(new THREE.CylinderGeometry(9, 10, 10, 8), BARK, { seed: sid(), jitter: 0.2 }), 0, 5, 4); // stump table
  add(mesh(new THREE.CylinderGeometry(10.5, 10.5, 1.6, 9), PAL.sandyBrown, { wood: true, seed: sid() }), 0, 10.6, 4);
  path(D + 10, D + 70, 1); meadow(48, 80, 12, 3); rock(-58, -20, 9, 1); rock(52, 30, 6, 2);
}
