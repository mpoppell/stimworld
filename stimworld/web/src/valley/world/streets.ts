/* streets (world)
   For: where the streets run, which spots are taken, and how to stand something on the ground.
   Remember: tell clear() about anything big, so nothing else is put on top of it. */
import { DATA } from "./day";
import { height, riverW, riverX } from "./hills";
import { smooth } from "./random";
import type { Model, Spot, Spot3 } from "./types";

// Main streets run along each bank; streets cross at both bridges; side streets run into the blocks;
// two old highways climb out of the valley into the wasteland.
export const ROADS: Spot[][] = (() => {
  const L: Spot[][] = [];
  const along = (side: number, z0: number, z1: number) => { const pts: Spot[] = []; for (let z = z0; z <= z1; z += 80) pts.push([riverX(z) + side * 340, z]); return pts; };
  const cross = (z: number, x0: number, x1: number) => { const pts: Spot[] = [], n = Math.max(1, Math.round(Math.abs(x1 - x0) / 120)); for (let i = 0; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, z]); return pts; };
  L.push(along(-1, -1300, 1500), along(1, -1300, 1500));
  [-160, 430].forEach((z) => { L.push(cross(z, -1750, riverX(z) - riverW(z) - 30)); L.push(cross(z, riverX(z) + riverW(z) + 30, 1750)); });
  L.push(cross(880, -1300, riverX(880) - 340), cross(-560, -1100, riverX(-560) - 340), cross(130, riverX(130) + 340, 1350), cross(-430, riverX(-430) + 340, 700));
  L.push([[-1750, 430], [-2200, 560], [-2900, 820], [-3900, 1150]]);
  L.push([[1750, -160], [2200, -330], [2900, -620], [3900, -980]]);
  // the old road into town: in from the wasteland at the front, onto the home main street
  L.push([[riverX(1250) - 340, 1250], [-620, 1330], [-1050, 1260], [-1550, 1340], [-2100, 1520], [-2900, 1640], [-4200, 1900]]);
  return L;
})();
export const SEGS: number[][] = [];
ROADS.forEach((pts) => { for (let i = 1; i < pts.length; i++) SEGS.push([pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]]); });
export function roadDist(x: number, z: number) {
  let best = 1e9;
  for (const [ax, az, bx, bz] of SEGS) {
    const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) best = d;
  }
  return best;
}
export const PLOTS: Record<string, number[][]> = { home: [], work: [] }; // filled in by placePlots(), once the streets and landmarks are known
// What the colony has claimed: [x, z, radius]. Green ground grows only around these, and they reach a little
// further as more tasks get finished. Reclaimed ruins add their own claim.
export const CLAIMS: Spot3[] = [];
export function claimAt(x: number, z: number) {
  const g = greenR / 415; let c = 0;
  for (const [cx, cz, r] of CLAIMS) { const R = r * g, d = Math.hypot(x - cx, z - cz); if (d < R) { const v = 1 - smooth(R * 0.5, R, d); if (v > c) c = v; } }
  return c;
}
export let greenR = 260 + DATA.finished * 5; // grows with finished work; scales every claim // how far the green reaches from the river; grows with finished work
export const setGreenR = (v: number) => (greenR = v);
export const at = (o: Model, x: number, z: number, dy = 0) => { o.position.set(x, height(x, z) + dy, z); return o; };
export const KEEP_CLEAR: Spot3[] = [];
export const clear = (x: number, z: number, r: number) => KEEP_CLEAR.push([x, z, r]);
export let greenGoal = greenR;
export const setGreenGoal = (v: number) => (greenGoal = v);
