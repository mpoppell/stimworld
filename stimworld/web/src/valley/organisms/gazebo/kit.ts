/* kit (organism)
   For: the parts the meeting place is made of: logs, beams, vines, benches, stones and flowers.
   Remember: each part takes the next number for its seed, so the order you add them in changes their colours. */
import * as THREE from "three";
import { hash } from "../../world/random";
import type { Model } from "../../world/types";
import { mesh } from "../../atoms/mesh";
import { BLOOM } from "../../atoms/paints";
import { PAL } from "../../atoms/palette";
import { flowers } from "../../molecules/flowers";

export const LOG = [PAL.rawSienna, PAL.muddyBrown, PAL.leather, PAL.rawUmber], SHINGLE = [PAL.mediumGrey, PAL.oliveBrown, PAL.purpleGrey], MOSS = PAL.khakiGreen, BARK = PAL.darkOliveGreen;

/** The parts, each of which adds itself to `gz`. */
export function gazeboKit(gz: Model) {
  const add = (m: Model, x: number, y: number, z: number, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; gz.add(m); return m; };
  let sd = 1700; const sid = () => sd++;
  const log = (r: number, h: number, x: number, z: number, k = 0) => { const m = add(mesh(new THREE.CylinderGeometry(r * 0.9, r * 1.08, h, 7), LOG[k % 4], { wood: true, seed: sid(), jitter: 0.22 }), x, h / 2 - 1, z, hash(k, 3) * 3); m.rotation.z = (hash(k, 4) - 0.5) * 0.04; return m; };
  const beam = (x1: number, z1: number, x2: number, z2: number, y: number, r = 2.4, k = 0) => { const len = Math.hypot(x2 - x1, z2 - z1), m = add(mesh(new THREE.CylinderGeometry(r, r * 1.05, len + 6, 6), LOG[(k + 1) % 4], { wood: true, seed: sid(), jitter: 0.2 }), (x1 + x2) / 2, y, (z1 + z2) / 2); m.rotation.set(0, -Math.atan2(z2 - z1, x2 - x1), Math.PI / 2); return m; };
  // climbing plants: a column of leafy clumps up a post, with a few flowers in them
  const vine = (x: number, z: number, h: number, k: number) => { for (let y = 4, i = 0; y < h; y += 7 + hash(k, i) * 4, i++) { const a = hash(k, i + 9) * 6.28, r = 2.5 + hash(k, i + 2) * 2;
      add(mesh(new THREE.IcosahedronGeometry(3.6 + hash(k, i + 5) * 2.4, 0), hash(k, i + 7) > 0.5 ? PAL.leaf : MOSS, { seed: sid(), jitter: 0.3 }), x + Math.cos(a) * r, y, z + Math.sin(a) * r);
      if (hash(k, i + 11) > 0.55) add(mesh(new THREE.IcosahedronGeometry(1.6, 0), BLOOM[(k + i) % BLOOM.length], { jitter: 0 }), x + Math.cos(a) * (r + 3), y + 1.5, z + Math.sin(a) * (r + 3)); } };
  const logBench = (x: number, z: number, ry: number, len: number, k: number) => { const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = ry; gz.add(b);
    const seat = mesh(new THREE.CylinderGeometry(4.2, 4.4, len, 7), LOG[k % 4], { wood: true, seed: sid(), jitter: 0.2 }); seat.rotation.z = Math.PI / 2; seat.position.y = 8; b.add(seat);
    [-1, 1].forEach((s2) => { const st = mesh(new THREE.CylinderGeometry(3.4, 3.8, 6, 7), BARK, { seed: sid(), jitter: 0.2 }); st.position.set(s2 * len * 0.32, 3, 0); b.add(st); }); };
  // wildflowers in loose drifts, not beds; a few boulders; a path of irregular flat stones
  const meadow = (r0: number, r1: number, n: number, k0: number) => { for (let i = 0; i < n; i++) { const a = hash(k0, i) * 6.28, d = r0 + hash(k0, i + 50) * (r1 - r0), x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.38) continue; // keep the path clear (it comes in from +z)
      add(mesh(new THREE.IcosahedronGeometry(4 + hash(k0, i + 7) * 4, 0), hash(k0, i + 3) > 0.4 ? PAL.leaf : MOSS, { seed: sid(), jitter: 0.35 }), x, 1.5, z).scale.y = 0.6;
      flowers(gz, x, 3, z, 9, k0 * 7 + i); } };
  const rock = (x: number, z: number, s: number, k: number) => { const m = add(mesh(new THREE.DodecahedronGeometry(s, 0), [PAL.grey58, PAL.grey52c, PAL.grey62][k % 3], { seed: sid(), jitter: 0.3 }), x, s * 0.25, z, hash(k, 2) * 6); m.scale.set(1.2, 0.6, 1); };
  const path = (from: number, to: number, k0: number) => { for (let d = from, i = 0; d < to; d += 17 + hash(k0, i) * 5, i++) { // a gently winding line of flat stones
      const m = add(mesh(new THREE.CylinderGeometry(5 + hash(k0, i + 1) * 2, 6 + hash(k0, i + 1) * 2, 1.4, 6), PAL.stone, { seed: sid(), jitter: 0.2 }), Math.sin(d / 40) * 10 + (hash(k0, i + 2) - 0.5) * 4, 0.3, d, hash(k0, i + 3) * 3); m.scale.x = 0.9 + hash(k0, i + 4) * 0.4; } };
  const tree = (x: number, z: number, h: number, k: number) => { add(mesh(new THREE.CylinderGeometry(2.2, 3.4, h, 6), BARK, { seed: sid(), jitter: 0.2 }), x, h / 2, z);
    for (let i = 0; i < 4; i++) add(mesh(new THREE.IcosahedronGeometry(h * 0.32 + hash(k, i) * 6, 1), i % 2 ? PAL.leaf : MOSS, { seed: sid(), jitter: 0.25 }), x + (hash(k, i + 1) - 0.5) * h * 0.4, h + (hash(k, i + 2) - 0.3) * h * 0.3, z + (hash(k, i + 3) - 0.5) * h * 0.4); };
  return { add, sid, log, beam, vine, logBench, meadow, rock, path, tree };
}
export type Kit = ReturnType<typeof gazeboKit>;
