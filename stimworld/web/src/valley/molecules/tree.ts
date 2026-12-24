/* tree (molecule)
   For: trees and bushes.
   Remember: they're gathered into one mesh by the merging in atoms, so call them only while the valley is being built. */
import * as THREE from "three";
import { height } from "../world/hills";
import { hash } from "../world/random";
import { addPart, M } from "../atoms/merge";
import { AUTUMN, CROWNS } from "../atoms/paints";
import { PAL } from "../atoms/palette";

/** Deciduous trees, in four kinds: a broad oak, a pale-barked birch, a round maple (now and then turning gold and rust),
    and a vase-shaped elm. A real trunk, limbs reaching out, and a faceted canopy built from clumps at the limb ends. */
const LIMB = (x: number, y: number, z: number, len: number, r: number, yaw: number, lean: number) => new THREE.Matrix4().compose(new THREE.Vector3(x + Math.cos(yaw) * Math.sin(lean) * len / 2, y + Math.cos(lean) * len / 2, z + Math.sin(yaw) * Math.sin(lean) * len / 2),
  new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(yaw) * Math.sin(lean), Math.cos(lean), Math.sin(yaw) * Math.sin(lean))), new THREE.Vector3(1, 1, 1));
export function tree(x: number, z: number, s: number, k: number, cs?: string[]) {
  const y = height(x, z), kind = Math.floor(hash(k, 7) * 4);
  let c = cs || CROWNS[k % 3];
  if (kind === 2 && hash(k, 8) > 0.72) c = [AUTUMN[k % 3], AUTUMN[(k + 1) % 3], PAL.gold]; // a maple turning
  const bark = kind === 1 ? PAL.white : PAL.milkChocolate;
  const H = [26, 34, 22, 30][kind] * s, spread = [0.9, 0.35, 0.6, 0.75][kind], limbs = [4, 3, 4, 5][kind];
  addPart(new THREE.CylinderGeometry(2.4 * s * (kind === 1 ? 0.7 : 1), 4.4 * s * (kind === 1 ? 0.7 : 1), H, 5), bark, M(x, y + H / 2, z), k);
  if (kind === 1) for (let i = 0; i < 3; i++) addPart(new THREE.BoxGeometry(3.4 * s, 1.6 * s, 3.4 * s), PAL.charcoal, M(x, y + H * (0.25 + i * 0.22), z), k + i, 0); // birch bark marks
  for (let i = 0; i < limbs; i++) {
    const yaw = (i / limbs) * Math.PI * 2 + hash(k, i) * 0.8, lean = 0.5 + spread * 0.6 + hash(k, i + 5) * 0.2, len = (14 + hash(k, i + 9) * 8) * s * (0.7 + spread * 0.5);
    addPart(new THREE.CylinderGeometry(1 * s, 2.2 * s, len, 4), bark, LIMB(x, y + H * 0.85, z, len, 0, yaw, lean), k + 10 + i);
    const tx = x + Math.cos(yaw) * Math.sin(lean) * len, ty = y + H * 0.85 + Math.cos(lean) * len, tz = z + Math.sin(yaw) * Math.sin(lean) * len;
    const r = (kind === 1 ? 9 : 14 + hash(k, i + 13) * 5) * s;
    addPart(new THREE.IcosahedronGeometry(r, 0), c[i % 2], M(tx, ty + r * 0.3, tz, 1, kind === 1 ? 1.3 : 0.75), k + 20 + i);
  }
  // the crown's middle and top, so it reads as one canopy rather than separate balls
  const top = y + H * 0.85 + (kind === 1 ? 22 : 16) * s;
  addPart(new THREE.IcosahedronGeometry((kind === 1 ? 11 : 18 + spread * 6) * s, 0), c[0], M(x, top, z, 1 + spread * 0.25, kind === 1 ? 1.4 : 0.7), k + 30);
  addPart(new THREE.IcosahedronGeometry((kind === 1 ? 8 : 12) * s, 0), c[2], M(x + 3 * s, top + (kind === 1 ? 16 : 10) * s, z - 2 * s, 1, kind === 1 ? 1.4 : 0.8), k + 31);
  if (kind === 3) addPart(new THREE.IcosahedronGeometry(10 * s, 0), c[1], M(x - 8 * s, top + 6 * s, z + 6 * s, 1, 0.8), k + 32);
}
export function bush(x: number, z: number, s: number, k: number) {
  const y = height(x, z), c = CROWNS[(k + 1) % 3];
  addPart(new THREE.IcosahedronGeometry(12 * s, 1), c[0], M(x, y + 7 * s, z, 1.3, 0.75), k);
  addPart(new THREE.IcosahedronGeometry(8 * s, 1), c[2], M(x + 6 * s, y + 12 * s, z + 3 * s, 1, 0.8), k + 1);
}
export function deadTree(x: number, z: number, s: number, k: number) {
  const y = height(x, z);
  addPart(new THREE.CylinderGeometry(2.5 * s, 4.5 * s, 46 * s, 5), PAL.camoGreen, M(x, y + 23 * s, z), k);
  [[-0.7, 30], [0.6, 36], [-0.3, 42]].forEach(([a, h], i) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x + a * 8 * s, y + h * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, i, a)), new THREE.Vector3(1, 1, 1)); addPart(new THREE.CylinderGeometry(1.2 * s, 2 * s, 20 * s, 4), PAL.camoGreen, m, k + i); });
}
