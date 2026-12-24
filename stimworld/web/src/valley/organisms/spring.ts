/* spring (organism)
   For: the healing spring at the head of the river.
   Remember: the colony was built around it. */
import * as THREE from "three";
import { DATA } from "../world/day";
import { SPRING } from "../world/hills";
import { place } from "../world/places";
import { at, clear } from "../world/streets";
import { mesh } from "../atoms/mesh";
import { PAL } from "../atoms/palette";

/** The spring, where the colony started: a stone-ringed well and the first hut, by the bridge on the home bank. */
export function springModel() {
  const g = new THREE.Group();
  for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2, r = mesh(new THREE.DodecahedronGeometry(9, 0), PAL.grey49b, { seed: k }); at(r, SPRING.x + Math.cos(a) * 26, SPRING.y - 90 + Math.sin(a) * 26, 3).scale.y = 0.7; g.add(r); }
  const pool = mesh(new THREE.CylinderGeometry(20, 20, 2, 10), PAL.water, { glow: true }); at(pool, SPRING.x, SPRING.y - 90, 4); g.add(pool);
  const hut = mesh(new THREE.BoxGeometry(46, 34, 46), PAL.sand); at(hut, SPRING.x, SPRING.y, 17); g.add(hut);
  const roof = mesh(new THREE.ConeGeometry(40, 26, 4), PAL.terra); at(roof, SPRING.x, SPRING.y, 47).rotation.y = Math.PI / 4; g.add(roof);
  const lamp = mesh(new THREE.OctahedronGeometry(6, 0), PAL.amber, { glow: true }); at(lamp, SPRING.x + 34, SPRING.y + 20, 30); g.add(lamp);
  return g;
}
export function buildSpring() {
  const g = springModel();
  clear(SPRING.x, SPRING.y - 40, 90);
  place("oasis", g, { kind: "Where it started", title: "The spring", body: () => [["Days in the valley", DATA.day], ["Tasks finished", DATA.finished]], note: "The first hut, beside the bridge. Every finished task pushes the green a little further out from here. It never shrinks back." });
}
