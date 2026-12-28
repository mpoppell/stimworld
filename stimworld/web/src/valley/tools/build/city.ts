/* city (tool)
   For: the town you're building: its roads, plots and props, and what they cost.
   Remember: supplies are earned by finishing tasks. */
import * as THREE from "three";
import { DATA } from "../../world/day";
import { places } from "../../world/places";
import { RECLAIMED, reclaimCost } from "../../world/reclaim";
import { riverDist } from "../../world/hills";
import { roadDist } from "../../world/streets";
import type { City, CityRoad } from "../../world/types";
import { box } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { COLONY } from "../../organisms/folk/folk";
import { PROPS } from "./propKinds";
import { distanceToRoad, lenOf, pathOf, stepsAlong } from "./roads";
import { LAY, ORIG } from "../edit/layout";

/* building the valley: roads, zones that fill with your work, decorations and services, all paid for in supplies.
   Supplies are earned by work (sample numbers for now: DATA.points). Anything you build can be removed for a full refund,
   so trying an idea costs nothing. Saved with the layout ("city" in layout/valley), so it shows in the game. */
export const DAY_OF_WORK = 40; // supplies for a typical day's work
export const CITY = new THREE.Group();
 CITY.userData.asset = "city";
export const PLAN: any = { on: false, tool: null, kind: null, a: 0, start: null, bend: null, tan: null, mode: "free" };
export const city = (): City => (LAY.city = LAY.city || { roads: [], zones: [], props: [], extra: 0, nid: 1 });
export const ROAD_COST = (L: number) => Math.max(1, Math.round((L / 100) * 3)), PLOT_COST = 4;
export const earned = () => (DATA.points || 0) + city().extra; // extra: sample days here; in Stimworld, the grant that paid for the layout you brought
const reclaimSpent = () => (city().reclaimed || []).reduce((s, k) => { const R = places[k]?.ruin?.R; return s + (R ? reclaimCost(R) : 0); }, 0);
/** The ruins you've reclaimed, as saved with your town. */
export function syncReclaimed() { RECLAIMED.clear(); (city().reclaimed || []).forEach((k) => RECLAIMED.add(k)); }
function spent() { const c = city(); return reclaimSpent() + c.roads.reduce((s, r) => s + ROAD_COST(lenOf(pathOf(r))), 0) + c.zones.reduce((s, z) => s + z.plots.length * PLOT_COST, 0) + c.props.reduce((s, p) => s + PROPS[p.kind][1], 0); }
export const supplies = () => earned() - spent();

function obstacles() { // ruins and walls where they stand now: moved ones where they went, cleared ones gone
  const out: any[] = []; ORIG.forEach((B, k) => { if (!/^(ruin|walls):/.test(k) || LAY.swaps[k] === "none") return; const m = LAY.moves[k] || { dx: 0, dz: 0 }; out.push([B.px + m.dx, B.pz + m.dz, k.startsWith("walls") ? 0.7 : 1]); }); return out; }
export const nearRuin = (x: number, z: number, d: number) => obstacles().some(([ox, oz, f]) => Math.hypot(ox - x, oz - z) < d * f);
// zoning a road: plots down both sides, facing it, wherever there's room
export function plotsFor(r: CityRoad) {
  const c = city(), out = [], taken = c.zones.flatMap((z) => z.plots), W = stepsAlong(pathOf(r), 10), L = W[W.length - 1].s;
  for (let d = 80; d <= L - 80; d += 150) for (const sd of [-1, 1]) {
    const q = W.reduce((b2, w) => (Math.abs(w.s - d) < Math.abs(b2.s - d) ? w : b2)), nx = -q.tz, nz = q.tx, x = q.x + nx * sd * 140, z = q.z + nz * sd * 140;
    if (riverDist(x, z) < 70 || roadDist(x, z) < 130 || nearRuin(x, z, 170) || taken.concat(out).some((p) => Math.hypot(p.x - x, p.z - z) < 140)) continue;
    if (c.roads.some((o) => o !== r && distanceToRoad(x, z, o) < 130) || c.props.some((p) => Math.hypot(p.x - x, p.z - z) < 70)) continue;
    out.push({ x: Math.round(x), z: Math.round(z), a: Math.atan2(-sd * nx, -sd * nz) });
  }
  return out;
}
export function homesGrown() { // which zoned plots have grown a home: one per day's work earned since they were zoned, oldest first
  const P = earned(), grown = new Set(); let t = 0;
  city().zones.forEach((z) => z.plots.forEach((_, i) => { t = Math.max(t, z.at) + DAY_OF_WORK; if (P >= t) grown.add(z.id + ":" + i); }));
  return { grown, next: t };
}
export function countCity() {
  COLONY.homes.push(() => { const { grown } = homesGrown(), out: any[] = []; city().zones.forEach((z) => z.plots.forEach((p, i) => { if (grown.has(z.id + ":" + i)) out.push({ key: `plot:${z.id}:${i}`, p: { x: p.x, z: p.z } }); })); return out; });
  COLONY.services.push(() => city().props.filter((p) => PROPS[p.kind] && PROPS[p.kind][2] === "service").map((p) => ({ key: "prop:" + p.id, p: { x: p.x, z: p.z } })));
}
export function nextGrowIn() { const P = earned(); let t = 0, n: any = null; city().zones.forEach((z) => z.plots.forEach(() => { t = Math.max(t, z.at) + DAY_OF_WORK; if (n === null && P < t) n = t - P; })); return n; }
export function pegs() { const g = new THREE.Group(); [[-50, -50], [50, -50], [-50, 50], [50, 50]].forEach(([x, z]) => g.add(box(2.5, 12, 2.5, PAL.gold, x, 6, z)));
  [[0, -50, 100, 1.4], [0, 50, 100, 1.4]].forEach(([x, z, w, d]) => g.add(box(w, 1, d, PAL.offWhite, x, 9, z))); [[-50, 0], [50, 0]].forEach(([x, z]) => g.add(box(1.4, 1, 100, PAL.offWhite, x, 9, z))); return g; }
