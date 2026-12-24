/* paths (organism)
   For: the footpaths people use, and finding the way between two places.
   Remember: people keep to the pavements where they can. */
import { PAVE } from "../../land/pavements";

/* the pavements as a graph, for finding the way between two places */
let WALK: any = null;
function walkGraph() {
  if (WALK && WALK.runs === PAVE.runs) return WALK;
  const R = PAVE.runs, off: any[] = [], pts: any[] = []; let n = 0;
  R.forEach((r, ri) => { off[ri] = n; r.forEach((p) => pts.push(p)); n += r.length; });
  const adj = Array.from({ length: n }, (): number[][] => []), link = (a: number, b: any) => { const d = Math.hypot(pts[a].x - pts[b].x, pts[a].z - pts[b].z); adj[a].push([b, d]); adj[b].push([a, d]); };
  R.forEach((r, ri) => { for (let i = 1; i < r.length; i++) link(off[ri] + i - 1, off[ri] + i); });
  PAVE.links.forEach((ends, ri) => (ends || []).forEach((list, end) => list.forEach(([rj, pj]) => link(off[ri] + (end ? R[ri].length - 1 : 0), off[rj] + pj))));
  return (WALK = { runs: R, pts, adj });
}
function nearestNode(G: any, p: any) { let best = -1, bd = Infinity; for (let i = 0; i < G.pts.length; i += 1) { const q = G.pts[i], d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; best = i; } } return [best, Math.sqrt(bd)]; }
export function route(a: any, b: any) {
  const G = walkGraph(), direct = [{ x: a.x, z: a.z }, { x: b.x, z: b.z }];
  if (!G.pts.length) return direct;
  const [s, ds] = nearestNode(G, a), [t, dt2] = nearestNode(G, b);
  if (s < 0 || t < 0 || ds + dt2 > Math.hypot(a.x - b.x, a.z - b.z)) return direct; // closer to walk straight across
  const dist = new Float64Array(G.pts.length).fill(Infinity), prev = new Int32Array(G.pts.length).fill(-1), heap = [[0, s]]; dist[s] = 0;
  while (heap.length) { // Dijkstra with a small binary heap
    let [d, u] = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last!; let i = 0; for (;;) { const l = 2 * i + 1, r2 = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r2 < heap.length && heap[r2][0] < heap[m][0]) m = r2; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; } }
    if (d > dist[u]) continue; if (u === t) break;
    for (const [v, w] of G.adj[u]) { const nd = d + w; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; heap.push([nd, v]); let i = heap.length - 1; while (i > 0) { const pa = (i - 1) >> 1; if (heap[pa][0] <= heap[i][0]) break; [heap[pa], heap[i]] = [heap[i], heap[pa]]; i = pa; } } }
  }
  if (!isFinite(dist[t]) || dist[t] + ds + dt2 > 1.5 * Math.hypot(a.x - b.x, a.z - b.z) + 150) return direct; // the pavements wander off round town: cut across instead
  const path = []; for (let u = t; u >= 0; u = prev[u]) { path.push({ x: G.pts[u].x, z: G.pts[u].z }); if (u === s) break; }
  path.reverse(); return [{ x: a.x, z: a.z }, ...path.filter((_, i) => i % 2 === 0 || i === path.length - 1), { x: b.x, z: b.z }];
}
