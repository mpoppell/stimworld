/* shell (organism)
   For: a ruin's concrete shell: its weathered walls, floors, empty windows and door frame.
   Remember: it stays when the ruin is reclaimed, under the new walls. */
import * as THREE from "three";
import { hash, vnoise } from "../../world/random";
import type { Model, RuinSpot } from "../../world/types";
import { bakeInto } from "../../atoms/merge";
import { box } from "../../atoms/mesh";
import { CONCRETE } from "../../atoms/paints";
import { col, PAL } from "../../atoms/palette";

/** How tall one floor is. */
export const F = 46;
/** The size of the front door. */
export const doorOf = (R: RuinSpot) => ({ dw: Math.min(26, R.w * 0.22), dh: F * 0.68 });
/** Whether window `i` of `n` on the ground floor would sit where the front door goes. */
export const atDoor = (R: RuinSpot, s: number, f: number, wx: number, fw: number, n: number) => s === 0 && f === 0 && Math.abs(wx) < doorOf(R).dw / 2 + fw / n * 0.3 + 4;

type Wall = (g: THREE.Group, fw: number, off: number, s: number) => void;
/** Draws all four walls. `wall` gets the wall's width, how far out it is, and which one it is: 0 is the front. */
export function walls(R: RuinSpot, into: Model, wall: Wall) {
  for (let s = 0; s < 4; s++) { const g = new THREE.Group(), fw = s % 2 ? R.d : R.w, off = (s % 2 ? R.w : R.d) / 2; wall(g, fw, off, s); g.rotation.y = (s * Math.PI) / 2; bakeInto(into, g); }
}

export function buildShell(root: Model, R: RuinSpot, k: number) {
  const H = R.floors * F, c0 = CONCRETE[k % 4], { dw, dh } = doorOf(R), front = R.d / 2;
  // the shell: weathered grey concrete, darker where the rain has run off the roof
  const CHIP = col(PAL.grey78), DAMP = col(PAL.darkTeal);
  root.add(box(R.w, H, R.d, c0, 0, H / 2, 0, { seed: 200 + k, jitter: 0.04, paint: (x: number, y: number, z: number, nx: number, ny: number, _nz: number, base: THREE.Color) => { // weathered concrete: damp at the foot, chipped pale at the corners
    if (ny > 0.5) return null; const yw = y + H / 2, side = Math.abs(nx) > 0.5 ? R.d / 2 - Math.abs(z) : R.w / 2 - Math.abs(x);
    if (yw < 10 + vnoise(x * 0.05 + z * 0.05, k) * 12) return base.clone().lerp(DAMP, 0.45); // damp creeping up from the ground
    if (side < 7 && vnoise(yw * 0.08, k + x * 0.01) > 0.45) return base.clone().lerp(CHIP, 0.4); // chipped corner edges
    if (yw > H - 6) return base.clone().multiplyScalar(0.62); // the dark band under the roof edge
    return null; } })); // plain weathered concrete; moss and vines are laid over it (see overgrow). No band on top: it fought the roof for depth and flickered
  for (let f = 1; f < R.floors; f++) root.add(box(R.w + 3, 4, R.d + 3, CONCRETE[(k + f) % 4], 0, f * F, 0, { seed: 204 + f })); // floor slabs show as ledges
  walls(R, root, (g, fw, off, s) => {
    const n = Math.max(2, Math.round(fw / 30)), z = off + 1;
    for (let f = 0; f < R.floors; f++) for (let i = 0; i < n; i++) {
      const wx = -fw / 2 + ((i + 0.5) * fw) / n, wy = f * F + F * 0.55;
      if (atDoor(R, s, f, wx, fw, n)) continue; // the front door goes here
      g.add(box(fw / n * 0.5, F * 0.42, 3, PAL.charcoal, wx, wy, z)); // empty window
      g.add(box(fw / n * 0.6, 3, 5, PAL.battleshipGrey, wx, wy - F * 0.23, z + 1.5)); // sill
      const drip = col(c0).multiplyScalar(0.7).getStyle(); // rain has run off each sill and stained the wall below it
      [-0.22, 0.05, 0.2].forEach((t, j) => { const len = F * (0.12 + hash(k * 13 + f + s, i * 3 + j) * 0.3); if (hash(i + j, f + s + k) < 0.25) return;
        g.add(box(2 + hash(i, j + f) * 2.5, len, 1, drip, wx + (fw / n) * 0.6 * t, wy - F * 0.25 - len / 2, z + 0.5, { jitter: 0.02, detail: true })); });
    }
    for (let i = 0; i < 2; i++) { const cr = box(2, 16 + hash(k, s * 9 + i + 95) * 22, 1.5, PAL.charcoal, (hash(k, s * 9 + i + 96) - 0.5) * fw * 0.9, H * (0.2 + hash(k, s * 9 + i + 97) * 0.6), z + 0.5); cr.rotation.z = (hash(k, s * 9 + i + 98) - 0.5) * 1.4; g.add(cr); }
  });
  // a doorway in the middle of the street front, on the ground floor (front faces the street: +z)
  root.add(box(dw + 8, dh + 5, 4, PAL.battleshipGrey, 0, (dh + 5) / 2, front + 1)); // a concrete surround
  root.add(box(dw + 12, 3, 10, PAL.battleshipGrey, 0, 1.5, front + 4)); // a worn step
}
