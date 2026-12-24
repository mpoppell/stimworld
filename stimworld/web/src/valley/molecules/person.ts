/* person (molecule)
   For: one colonist.
   Remember: the folk file walks them about. */
import * as THREE from "three";
import { mesh } from "../atoms/mesh";
import { PAL } from "../atoms/palette";

export function person(c: string, s: number) {
  const g = new THREE.Group();
  // about 1.75 m: legs, body, head, in the same ~14 units to the metre as the buildings
  [-1, 1].forEach((sd) => { const leg = mesh(new THREE.CylinderGeometry(1.3, 1.2, 10, 5), PAL.gunmetal, { seed: s + 2 }); leg.position.set(sd * 1.8, 5, 0); g.add(leg); });
  const body = mesh(new THREE.CylinderGeometry(3.4, 3.8, 10, 6), c, { seed: s }); body.position.y = 15; g.add(body);
  const head = mesh(new THREE.IcosahedronGeometry(3.1, 0), PAL.paleSalmon, { seed: s + 1 }); head.position.y = 23; g.add(head);
  return g;
}
