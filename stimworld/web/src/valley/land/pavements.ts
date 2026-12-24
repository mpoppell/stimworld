/* pavements (land)
   For: paths, and how pavements join at corners.
   Remember: people walk along these. */
import type { Path, Spot } from "../world/types";

// points every `step` along a path, each with its direction (smoothed through bends) and distance along
export function walkPath(pts: Spot[], step: number) {
  const out = [], segL = []; let L = 0; for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segL.push(l); L += l; }
  const n = Math.max(1, Math.ceil(L / step)); let seg = 0, acc = 0;
  for (let i = 0; i <= n; i++) { const s = (L * i) / n; while (seg < segL.length - 1 && acc + segL[seg] < s) { acc += segL[seg]; seg++; }
    const p0 = pts[seg], p1 = pts[seg + 1], sl = segL[seg] || 1, t = Math.min(1, Math.max(0, (s - acc) / sl));
    out.push({ x: p0[0] + (p1[0] - p0[0]) * t, z: p0[1] + (p1[1] - p0[1]) * t, tx: (p1[0] - p0[0]) / sl, tz: (p1[1] - p0[1]) / sl, s }); }
  for (let i = 1; i < out.length - 1; i++) { const tx = out[i + 1].x - out[i - 1].x, tz = out[i + 1].z - out[i - 1].z, l = Math.hypot(tx, tz) || 1; out[i].tx = tx / l; out[i].tz = tz / l; }
  return out;
}
/* Walkways: the pavements' centre lines, joined at their ends to whatever pavement is nearby (across a junction, round
   a corner, or across the road), so colonists can walk the town on the pavements and cross at junctions. */
export const PAVE: { town: Path[]; city: Path[]; runs: Path[]; links: number[][][][] } = { town: [], city: [], runs: [], links: [] };
export function linkPaves() {
  PAVE.runs = [...PAVE.town, ...PAVE.city].filter((r) => r.length > 1);
  const cell = 120, grid = new Map<string, number[][]>(), key = (x: number, z: number) => Math.floor(x / cell) + "," + Math.floor(z / cell);
  PAVE.runs.forEach((r, ri) => r.forEach((p, pi) => { const k = key(p.x, p.z); if (!grid.has(k)) grid.set(k, []); grid.get(k)!.push([ri, pi]); }));
  PAVE.links = PAVE.runs.map((r, ri) => [0, r.length - 1].map((end) => { const e = r[end], best = new Map<number, number[]>();
    for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) (grid.get(Math.floor(e.x / cell) + gx + "," + (Math.floor(e.z / cell) + gz)) || []).forEach(([rj, pj]) => {
      if (rj === ri) return; const d = Math.hypot(PAVE.runs[rj][pj].x - e.x, PAVE.runs[rj][pj].z - e.z); if (d > 115) return; const b = best.get(rj); if (!b || d < b[1]) best.set(rj, [pj, d]); });
    return [...best.entries()].map(([rj, [pj]]) => [rj, pj]); }));
}
