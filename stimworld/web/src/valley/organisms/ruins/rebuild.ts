/* rebuild (organism)
   For: clearing a ruin, a wall or a bridge, and building something else on its spot.
   Remember: what you choose is kept in this browser. */
import * as THREE from "three";
import { height } from "../../world/hills";
import { PICK_ONLY, pickables, place, places } from "../../world/places";
import { renderer, scene } from "../../world/renderer";
import type { Struct } from "../../world/types";
import { LOOK, looks } from "../../atoms/looks";
import { SWAP } from "../../atoms/materials";
import { BRIDGE_KINDS, BRIDGES_AT } from "../bridges";
import { BUILD } from "../homes/kinds";
import { ruins, WALLS } from "./list";

export const STRUCTS: Record<string, Struct> = {};
let STRUCT_SAVE: Record<string, string> = {};
 try { STRUCT_SAVE = JSON.parse(localStorage.getItem("landfall-structs") || "{}"); } catch (e) {}
function struct(key: string, info: any) { // info: { x, z, ry, original: [objects], bridge?: { w } }
  const S = { key, ...info, state: "standing", built: null, lot: null };
  STRUCTS[key] = S; places[key].struct = S;
  if (STRUCT_SAVE[key]) setStruct(S, STRUCT_SAVE[key], true);
  return S;
}
export function setStruct(S: Struct, state: string, quiet?: boolean) {
  S.state = state;
  S.original.forEach((o: any) => { if (o) o.visible = state === "standing"; });
  if (S.ruin) S.ruin.cleared = state !== "standing";
  if (S.built) { scene.remove(S.built); S.built = null; }
  if (state !== "standing" && !S.lot) { // nothing to see, but something to click: so a cleared spot can always be built on again
    S.lot = new THREE.Mesh(new THREE.BoxGeometry(S.bridge ? S.bridge.w : S.size || 120, S.bridge ? 10 : 30, S.bridge ? 84 : S.size || 120), PICK_ONLY);
    S.lot.position.set(S.x, S.bridge ? 6 : height(S.x, S.z) + 15, S.z); S.lot.rotation.y = S.ry || 0; S.lot.userData.pick = S.key; pickables.push(S.lot); scene.add(S.lot); }
  if (S.lot) S.lot.visible = state !== "standing";
  if (state !== "standing" && state !== "cleared") {
    let g;
    if (S.bridge) { g = BRIDGE_KINDS[state][1](S.bridge.w, 84); g.position.set(S.x, 0, S.z); }
    else { g = BUILD[state][1](1.05, S.key.length * 31 + Math.round(S.x)); g.position.set(S.x, height(S.x, S.z), S.z); g.rotation.y = S.ry || 0; }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.pick = S.key; pickables.push(o); try { if (looks[LOOK].toon) { const pr = SWAP.find(([a]) => a === o.material); if (pr) o.material = pr[1]; } } catch (e) {} } });
    scene.add(g); S.built = g;
  }
  if (!quiet) { if (state === "standing") delete STRUCT_SAVE[S.key]; else STRUCT_SAVE[S.key] = state; try { localStorage.setItem("landfall-structs", JSON.stringify(STRUCT_SAVE)); } catch (e) {} }
  renderer.shadowMap.needsUpdate = true;
}
export const structName = (S: Struct) => (S.state === "standing" ? null : S.state === "cleared" ? (S.bridge ? "Cleared crossing" : "Cleared lot") : (S.bridge ? BRIDGE_KINDS : BUILD)[S.state][0]);
export function readyStructs() {
  ruins.forEach((r) => { const key = Object.keys(places).find((k2) => places[k2].ruin === r); if (!key) return;
    struct(key, { x: r.R.x, z: r.R.z, ry: Math.atan2(r.R.face[0], r.R.face[1]), size: Math.max(r.R.w, r.R.d) + 30, original: [r.root, r.fWild, r.fKept], ruin: r }); });
  WALLS.forEach((wl, i) => { place("walls:" + i, wl.g, { kind: "Ruin", title: "Broken walls", body: () => [], note: "What's left of a building: a few walls standing in the open." });
    struct("walls:" + i, { x: wl.x, z: wl.z, ry: wl.ry, size: 130, original: [wl.g] }); });
  BRIDGES_AT.forEach((b) => struct(b.key, { x: b.x, z: b.z, ry: 0, original: [places[b.key].group], bridge: { w: b.w } }));
}
