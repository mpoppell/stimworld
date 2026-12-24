/* windows (molecule)
   For: windows: framed, round, and the ones that glow after dark.
   Remember: light comes from the glass itself. */
import * as THREE from "three";
import type { Model } from "../world/types";
import { box, mesh } from "../atoms/mesh";
import { PAL } from "../atoms/palette";

/** A real window: a pane of glass in a timber frame, with a cross bar and a sill. Lit ones glow warm at night. */
export function framedWindow(g: Model, x: number, y: number, z: number, w: number, h: number, lit = false, frame: string = PAL.milkChocolate) {
  g.add(box(w - 2, h - 2, 1.5, PAL.glass, x, y, z + 0.5, { win: true })); // every pane lights up at dusk and night
  [[x, y + h / 2, w + 2, 3], [x, y - h / 2, w + 2, 3]].forEach(([fx, fy, fw2, fh]) => g.add(box(fw2, fh, 3, frame, fx, fy, z + 1.2, { wood: true })));
  [[x - w / 2, y], [x + w / 2, y]].forEach(([fx, fy]) => g.add(box(3, h, 3, frame, fx, fy, z + 1.2, { wood: true })));
  g.add(box(2, h - 2, 2.4, frame, x, y, z + 1.3, { detail: true })); g.add(box(w - 2, 2, 2.4, frame, x, y + h * 0.1, z + 1.3, { detail: true })); // mullion and transom
  g.add(box(w + 6, 2.5, 5, frame, x, y - h / 2 - 2, z + 2, { wood: true })); // sill
}
export const roundWin = (g: Model, r: number, x: number, y: number, z: number, color = PAL.amber) => { const m = mesh(new THREE.CylinderGeometry(r, r, 3, 12), color, { glow: color === PAL.amber }); m.rotation.x = Math.PI / 2; m.position.set(x, y, z); g.add(m); return m; };
