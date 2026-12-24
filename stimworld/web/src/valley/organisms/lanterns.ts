/* lanterns (organism)
   For: the lanterns that rise when a task is finished.
   Remember: the frame loop lets them go. */
import * as THREE from "three";
import { scene } from "../world/renderer";
import type { Model } from "../world/types";
import { mesh } from "../atoms/mesh";
import { PAL } from "../atoms/palette";
import { STORES } from "./stores/stores";

/* lanterns rise from a finished task */
export const lanterns: any[] = [];
/* supplies earned: a few lanterns rise from the stores beside the hauler */
let SPRING_AT: any = null;
export function supplyBurst(n: number) {
  if (!SPRING_AT) SPRING_AT = STORES.centre();
  for (let k = 0; k < Math.min(6, Math.max(2, n)); k++) {
    const l = mesh(new THREE.OctahedronGeometry(7, 0), PAL.gold, { glow: true });
    l.position.copy(SPRING_AT).add(new THREE.Vector3((k - 2.5) * 22, 60 + (k % 3) * 12, ((k * 37) % 50) - 25));
    scene.add(l); lanterns.push({ l, v: 1.1 + (k % 3) * 0.3, life: 0 });
  }
}
export function launch(rec: { root: Model }) {
  for (let k = 0; k < 4; k++) {
    const l = mesh(new THREE.OctahedronGeometry(8, 0), PAL.gold, { glow: true });
    l.position.copy(rec.root.position).add(new THREE.Vector3((k - 1.5) * 26, 120, (k % 2) * 20));
    scene.add(l); lanterns.push({ l, v: 1.2 + k * 0.25, life: 0 });
  }
}
