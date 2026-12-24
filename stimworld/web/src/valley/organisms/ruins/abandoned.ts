/* abandoned (organism)
   For: what the years have done to a ruin: boards, holes, moss, vines and heaps of rubble.
   Remember: it goes when the ruin is reclaimed. */
import * as THREE from "three";
import { hash } from "../../world/random";
import type { Model, RuinSpot } from "../../world/types";
import { box, mesh } from "../../atoms/mesh";
import { overgrow } from "../../atoms/overgrow";
import { CONCRETE } from "../../atoms/paints";
import { PAL } from "../../atoms/palette";
import { atDoor, doorOf, F, walls } from "./shell";

export function buildAbandoned(wild: Model, R: RuinSpot, k: number) {
  const H = R.floors * F, { dw, dh } = doorOf(R), front = R.d / 2, lush = 0.35 + hash(k, 15) * 0.65; // how far nature has got
  wild.add(box(dw, dh, 3, PAL.dark, 0, dh / 2, front + 2.6)); // the doorway, dark inside
  [0.3, 0.55, 0.8].forEach((t, j) => { const pl = box(dw + 6, 4, 2, PAL.grey46b, 0, dh * t, front + 4.4, { seed: 470 + j }); pl.rotation.z = (hash(k, j + 140) - 0.5) * 0.5; wild.add(pl); }); // boarded across
  walls(R, wild, (g, fw, off, s) => {
    const n = Math.max(2, Math.round(fw / 30)), z = off + 1;
    for (let f = 0; f < R.floors; f++) for (let i = 0; i < n; i++) { if (hash(k * 7 + f + s * 3, i + 50) > 0.3) continue; // boarded up
      const wx = -fw / 2 + ((i + 0.5) * fw) / n, wy = f * F + F * 0.55; if (atDoor(R, s, f, wx, fw, n)) continue; [-0.5, 0.5].forEach((a) => { const pl = box(fw / n * 0.6, 4, 2, PAL.grey46b, wx, wy, z + 2.5, { seed: 410 + i }); pl.rotation.z = a; g.add(pl); }); }
    if (hash(k, s + 90) > 0.45) g.add(box(14 + hash(k, s + 92) * 16, 10 + hash(k, s + 93) * 14, 2, PAL.charcoal, (hash(k, s + 91) - 0.5) * fw * 0.7, H * (0.3 + hash(k, s + 94) * 0.5), z + 0.6)); // a hole punched through
  });
  overgrow(wild, R.w, H, R.d, lush, k); // moss and vines, cleared away when reclaimed
  for (let hp = 0; hp < 2; hp++) { if (hash(k, hp + 120) > 0.7) continue; // a heap of fallen concrete and plaster against a wall
    const s = Math.floor(hash(k, hp + 121) * 4), ang = (s * Math.PI) / 2, fw = s % 2 ? R.d : R.w, off = (s % 2 ? R.w : R.d) / 2 + 9, u = (hash(k, hp + 122) - 0.5) * fw * 0.6;
    const cx = Math.sin(ang) * off + Math.cos(ang) * u, cz = Math.cos(ang) * off - Math.sin(ang) * u;
    for (let r = 0; r < 7; r++) { const sz = 3 + hash(k + r, hp + 123) * 6, a = hash(r, k + hp) * 6.28, d = hash(k, r + hp * 9) * 14;
      const rb = mesh(new THREE.DodecahedronGeometry(sz, 0), CONCRETE[(k + r) % 4], { seed: 600 + r, jitter: 0.2 }); rb.scale.y = 0.6; rb.position.set(cx + Math.cos(a) * d, sz * 0.35, cz + Math.sin(a) * d); rb.rotation.y = a; wild.add(rb); }
    if (hash(k, hp + 125) > 0.5) { const sl = box(18, 3, 12, CONCRETE[(k + 2) % 4], cx, 3, cz, { jitter: 0.1 }); sl.rotation.set(0.25, ang, 0.1); wild.add(sl); } }
  // (no loose blocks round the base: the ruin is the building itself, overgrown)
}
