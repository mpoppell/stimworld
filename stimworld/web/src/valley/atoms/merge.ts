/* merge (atom)
   For: joining many small parts into one, so a whole town stays quick to draw.
   Remember: merged parts can't move or be picked on their own. */
import * as THREE from "three";
import type { Model } from "../world/types";
import { GLOW, LIT } from "./materials";
import { facet } from "./mesh";

// Trees: compact and lush, with soft rounded crowns. All of them are baked into one mesh so hundreds stay cheap.
export const bake: THREE.BufferGeometry[] = [];
export function addPart(geo: THREE.BufferGeometry, color: string, m: THREE.Matrix4, seed2?: number, jitter = 0.14) { const g = facet(geo, color, jitter, seed2); g.applyMatrix4(m); bake.push(g); }
export const M = (x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, ry = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz));
/* merging: many small parts become one mesh, so a whole town stays quick */
export function concat(list: THREE.BufferGeometry[]) {
  let n = 0; list.forEach((g: any) => (n += g.attributes.position.count));
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), colr = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0, ou = 0; list.forEach((g: any) => { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); colr.set(g.attributes.color.array, o); if (g.attributes.uv) uv.set(g.attributes.uv.array, ou); o += g.attributes.position.count * 3; ou += g.attributes.position.count * 2; });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(colr, 3)); g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}
export function flatten(group: Model) {
  const by = new Map();
  group.children.slice().forEach((ch: any) => { if (!ch.isMesh || ch.material.transparent || ch.material.alphaTest) return; // overlays stay separate
    const key = ch.material.uuid + (ch.userData.detail ? "d" : ""); // fine details are merged separately, so they can be hidden from far off
    ch.updateMatrix(); if (!by.has(key)) by.set(key, [ch.material, !!ch.userData.detail, []]); by.get(key)[2].push(ch.geometry.clone().applyMatrix4(ch.matrix)); group.remove(ch); });
  by.forEach(([mat, det, list]) => { const m = new THREE.Mesh(concat(list), mat); m.castShadow = !det && mat !== GLOW; m.receiveShadow = mat !== GLOW; if (det) m.userData.detail = true; group.add(m); });
  return group;
}

/* roads: cracked asphalt, weeds through the town, sand drifting over them out in the waste */
export const decor: THREE.BufferGeometry[] = []; // static wasteland bits, baked into one mesh at the end
// ...except the props worth looking at on their own, which each get a mesh of their own (still one per kind, so it stays quick)
export const WHITE_C = new THREE.Color(1, 1, 1);
export const CARS: { m: THREE.Matrix4; paint: string }[] = []; // where each wrecked car sits and its paint: one car model, drawn once per car by the graphics card
export const DECOR_SETS: Record<string, THREE.BufferGeometry[]> = {}, decorSet = (name: string) => (DECOR_SETS[name] = DECOR_SETS[name] || []);
export const DECOR_NAMES: Record<string, string> = { cars: "Wrecked cars", poles: "Power poles", rubble: "Rubble", overpass: "Broken overpass", watertower: "Water tower", windpump: "Windpump", railway: "Railway track", carriage: "Stranded carriage", sign: "Town sign", billboard: "Billboard" };
/** Bake a group's meshes into parent, keeping the group's own turn (so details can be drawn once per wall). */
export function bakeInto(parent: Model, group: Model) {
  group.updateMatrix();
  group.children.forEach((ch: any) => { ch.updateMatrix(); const g = ch.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(group.matrix, ch.matrix)); const m = new THREE.Mesh(g, ch.material); m.userData.detail = !!ch.userData.detail; m.castShadow = !m.userData.detail; parent.add(m); });
}
/** Whatever `draw` adds to the bake, taken out again as a model of its own, for the yard and the gallery. */
export function bakedModel(draw: () => void) { const n0 = bake.length; draw(); return new THREE.Mesh(concat(bake.splice(n0)), LIT); }
