/* draw (tool)
   For: drawing the town you've built, and wearing the ground under it.
   Remember: only what changed is built again. */
import { changed } from "../../world/changes";
import { STORES } from "../../organisms/stores";
import { SUPPLY } from "../../world/day";
import { height } from "../../world/hills";
import { hash } from "../../world/random";
import { renderer } from "../../world/renderer";
import { CLAIMS } from "../../world/streets";
import { NET } from "../../atoms/stone";
import { FACES, paintGround } from "../../land/ground";
import { buildNetwork } from "../../land/network";
import { BUILD, SITE_KINDS } from "../../organisms/homes/kinds";
import { city, CITY, homesGrown, pegs, PLAN, supplies } from "./city";
import { PROP_MODELS } from "./props";
import { distanceToRoad, pathOf, stepsAlong } from "./roads";

// painting the ground: like the town's streets, your roads colour the ground beneath them (tarmac, then a pavement
// edge), and roads and zoned plots claim the land round them, so the colony's green spreads out along what you build
const FIRST_ROADS = Float32Array.from(FACES.road), BUILT_CLAIMS: any[] = [];
 let paintedSig = "", paintedBox: any = null;
function paintCity() {
  const c = city(), sig = JSON.stringify([c.roads.map((r) => [r.a, r.b, r.c]), c.zones.map((z) => z.plots.length)]); if (sig === paintedSig) return; paintedSig = sig;
  const segs = c.roads.map((r) => r), box = [1e9, 1e9, -1e9, -1e9];
  segs.forEach((r) => pathOf(r).forEach(([x, z]: any) => { box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], z); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], z); }));
  const old = paintedBox; paintedBox = segs.length ? box : null;
  const within = (b: number[], x: number, z: number) => b && x > b[0] - 200 && x < b[2] + 200 && z > b[1] - 200 && z < b[3] + 200;
  for (let f = 0; f < FACES.x.length; f++) { const x = FACES.x[f], z = FACES.z[f]; if (!within(paintedBox, x, z) && !within(old, x, z)) continue;
    let d = FIRST_ROADS[f]; for (const r of segs) { const e = distanceToRoad(x, z, r); if (e < d) d = e; } FACES.road[f] = d; }
  BUILT_CLAIMS.forEach((cl) => { const i = CLAIMS.indexOf(cl); if (i >= 0) CLAIMS.splice(i, 1); }); BUILT_CLAIMS.length = 0;
  segs.forEach((r) => stepsAlong(pathOf(r), 140).forEach((q) => BUILT_CLAIMS.push([q.x, q.z, 190])));
  c.zones.forEach((z) => z.plots.forEach((pl) => BUILT_CLAIMS.push([pl.x, pl.z, 170])));
  CLAIMS.push(...BUILT_CLAIMS); paintGround();
}
export function drawCity() { // bring the scene in line with the saved city, building only what changed
  paintCity();
  const c = city(), want = new Map(), { grown } = homesGrown();
  const sig = c.roads.map((r) => r.a + "" + r.b + r.c).join("|"); // your roads are part of the street network: any change redraws it
  if (sig !== NET.sig) { NET.sig = sig; NET.player = c.roads.map((r) => pathOf(r)); buildNetwork(); }
  c.zones.forEach((z) => z.plots.forEach((p, i) => { const g = grown.has(z.id + ":" + i);
    want.set(`plot:${z.id}:${i}:${g}`, () => { const o = g ? BUILD[SITE_KINDS[Math.floor(hash(z.id * 13 + i, 5) * SITE_KINDS.length)]][1](1, z.id * 31 + i) : pegs(); o.position.set(p.x, height(p.x, p.z), p.z); o.rotation.y = p.a; return o; }); }));
  c.props.forEach((p) => want.set(`prop:${p.id}:${p.kind}:${p.x},${p.z},${p.a}`, () => { const o = PROP_MODELS[p.kind](); o.position.set(p.x, height(p.x, p.z), p.z); o.rotation.y = p.a; return o; }));
  PLAN.cache.forEach((o: any, k: any) => { if (!want.has(k)) { CITY.remove(o); PLAN.cache.delete(k); } });
  want.forEach((mk, k) => { if (PLAN.cache.has(k)) return; const o = mk(); o.userData.cityKey = k; o.traverse((m: any) => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); CITY.add(o); PLAN.cache.set(k, o); });
  SUPPLY.n = supplies(); STORES.update(SUPPLY.n); changed(); renderer.shadowMap.needsUpdate = true;
}
