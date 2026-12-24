/* folk (organism)
   For: the colonists: how many are out, where they go, and walking them there.
   Remember: there are more when more is built. */
import * as THREE from "three";
import { clock } from "../../world/clock";
import { height } from "../../world/hills";
import { places } from "../../world/places";
import { hash } from "../../world/random";
import { scene } from "../../world/renderer";
import type { Model } from "../../world/types";
import { SHIRTS } from "../../atoms/paints";
import { person } from "../../molecules/person";
import { route } from "./paths";
import { ruins } from "../ruins/list";

/* people: colonists stroll along their own bank */
export const folk: any[] = [];
/* colonists: only as many as there are homes in use, going between those homes and the colony's services.
   At the start that's the hauler's crew. Each reclaimed ruin, each home added in the editor and each home grown on
   a zoned plot brings two more. They walk the pavements where there are pavements, go inside for a while, then
   head home or on to another service. */
export const COLONY: { homes: (() => any[])[]; services: (() => any[])[]; [more: string]: any } = { homes: [], services: [] }; // Build and the editor add a function each that lists theirs (below)
const MAX_FOLK = 24;
export function buildFolk() {
  for (let k = 0; k < MAX_FOLK; k++) { const p = person(SHIRTS[k % SHIRTS.length], 400 + k); p.visible = false; scene.add(p); folk.push({ p, k, speed: 26 + hash(k, 6) * 16, path: null, seg: 0, t: 0, wait: hash(k, 2) * 8, home: null, at: null }); }
}
const CENTRES = new Map();
const centreOf = (o: Model, key?: string) => { const hit = key && CENTRES.get(key); if (hit && hit.o === o && hit.x === o.position.x && hit.z === o.position.z) return hit.c;
  const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); if (key) CENTRES.set(key, { o, x: o.position.x, z: o.position.z, c }); return c; };
function colonyPlaces() {
  const homes = [], services: any[] = [];
  if (places.ship) homes.push({ key: "ship", p: centreOf(places.ship.group, "ship"), cap: 3, name: "The hauler" });
  ruins.forEach((r, i) => { if (r.k > 0.5) homes.push({ key: "ruin:" + i, p: centreOf(r.root, "ruin:" + i), cap: 2 }); });
  if (places.home) homes.push({ key: "home", p: centreOf(places.home.group, "home"), cap: 2 });
  if (places.oasis) homes.push({ key: "oasis", p: centreOf(places.oasis.group, "oasis"), cap: 1 });
  COLONY.homes.forEach((fn) => { try { fn().forEach((h) => homes.push({ cap: 2, ...h })); } catch (e) {} });
  ["clinic", "stores", "plaza", "power", "station"].forEach((k) => { if (places[k]) services.push({ key: k, p: centreOf(places[k].group, k) }); });
  COLONY.services.forEach((fn) => { try { fn().forEach((x) => services.push(x)); } catch (e) {} });
  return { homes, services };
}
export let FOLK_N = 0, folkCheck = 0;
export const setFolkCheck = (v: number) => (folkCheck = v);
function planFolk(f: any, C: any) {
  const homeOf = C.homes[f.home] || C.homes[0]; if (!homeOf) { f.path = null; return; }
  const here = f.at || homeOf, svc = C.services;
  const there = here === homeOf || !svc.length || hash(f.k, Math.floor(clock)) < 0.35 ? (svc.length ? svc[Math.floor(hash(f.k * 7, Math.floor(clock * 3)) * svc.length)] : homeOf) : homeOf;
  const off = (p: any, s: number) => ({ x: p.x + (hash(f.k, s) - 0.5) * 50, z: p.z + (hash(f.k, s + 1) - 0.5) * 50 });
  f.path = route(off(here.p, 11), off(there.p, 13)); f.seg = 0; f.t = 0; f.dest = there;
}
export function walkFolk(f: any, dt: number) {
  if (f.k >= FOLK_N) { if (f.p.visible) f.p.visible = false; return; } // not living here yet
  if (f.wait > 0) { f.wait -= dt; if (f.wait <= 0) { const C = colonyPlaces(); planFolk(f, C); f.p.visible = !!f.path && f.k < FOLK_N; } return; }
  if (!f.path) { f.wait = 2; return; }
  const P = f.path, a = P[f.seg], b = P[f.seg + 1];
  if (!b) { f.at = f.dest; f.path = null; f.p.visible = false; f.wait = 3 + hash(f.k, Math.floor(clock)) * 9; return; } // gone inside for a while
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1; f.t += (dt * f.speed) / len;
  if (f.t >= 1) { f.seg++; f.t = 0; return; }
  const x = a.x + (b.x - a.x) * f.t, z = a.z + (b.z - a.z) * f.t;
  f.p.position.set(x, Math.max(height(x, z), -12) + 2.5, z); f.p.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
}
export function folkTick() { // how many colonists there are follows the homes in use
  const C = colonyPlaces(), n = Math.min(MAX_FOLK, C.homes.reduce((t, h) => t + h.cap, 0));
  if (n === FOLK_N) return; FOLK_N = n; let k = 0;
  C.homes.forEach((h, hi) => { for (let c = 0; c < h.cap && k < MAX_FOLK; c++, k++) folk[k].home = hi; });
  folk.forEach((f) => { if (f.k >= FOLK_N) { f.p.visible = false; f.path = null; } else if (!f.path && f.wait <= 0) f.wait = hash(f.k, 5) * 4; });
}
