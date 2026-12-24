/* fittings (molecule)
   For: small things fixed to a building: string lights, a chimney with smoke, and solar panels.
   Remember: the frame loop moves the smoke. */
import * as THREE from "three";
import { hash } from "../world/random";
import type { Model } from "../world/types";
import { addAt, box, facet, mesh } from "../atoms/mesh";
import { PAL } from "../atoms/palette";

export const SMOKE: { puff: THREE.Mesh; x: number; y: number; z: number; phase: number }[] = [], SMOKE_MAT = new THREE.MeshLambertMaterial({ color: PAL.white, transparent: true, opacity: 0.75 });
export function stringLights(g: Model, x0: number, x1: number, y: number, z: number) {
  for (let i = 0; i <= 6; i++) { const t = i / 6, sag = Math.sin(t * Math.PI) * 5; addAt(g, mesh(new THREE.SphereGeometry(1.8, 5, 3), PAL.gold, { glow: true }), x0 + (x1 - x0) * t, y - sag, z); }
}
export function chimney(g: Model, x: number, y: number, z: number, seed: number) {
  g.add(box(9, 22, 9, PAL.dustyRose, x, y + 11, z, { seed }));
  for (let i = 0; i < 3; i++) { const puff = new THREE.Mesh(facet(new THREE.IcosahedronGeometry(5, 0), PAL.white, 0, seed + i), SMOKE_MAT); puff.position.set(x, y + 24, z); g.add(puff); SMOKE.push({ puff, x, y: y + 24, z, phase: i / 3 + hash(seed, i) }); }
}
export function solarPair(g: Model, x: number, y: number, z: number, w = 40) { [-1, 1].forEach((sd) => { const pv = box(w, 3, 26, PAL.deepTeal, x + sd * (w / 2 + 2), y, z, { jitter: 0.05 }); pv.rotation.x = -0.5; g.add(pv); }); }
