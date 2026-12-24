/* shapes (organism)
   For: the blocks and rounds that the house, its furniture and its devices are made of.
   Remember: places are in metres on the plan, and S is how many units a metre is. */
import * as THREE from "three";
import type { Model } from "../../world/types";
import { box, mesh } from "../../atoms/mesh";

export function shapes(S: number) {
  const rect = (g: Model, x0: number, z0: number, x1: number, z1: number, y0: number, h: number, color: string, o = {}) => { const m = box((x1 - x0) * S, h * S, (z1 - z0) * S, color, ((x0 + x1) / 2) * S, (y0 + h / 2) * S, ((z0 + z1) / 2) * S, { jitter: 0.03, ...o }); g.add(m); return m; };
  const cyl = (g: Model, x: number, z: number, y0: number, r: number, h: number, color: string, o = {}) => { const m = mesh(new THREE.CylinderGeometry(r * S, r * S, h * S, 14), color, { jitter: 0.02, ...o }); m.position.set(x * S, (y0 + h / 2) * S, z * S); g.add(m); return m; };
  return { rect, cyl };
}
