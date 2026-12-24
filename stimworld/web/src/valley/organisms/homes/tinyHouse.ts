/* tinyHouse (organism)
   For: the tiny house on wheels.
   Remember: its floor is at height 0, and its front faces along +z. */
import * as THREE from "three";
import { box, mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { solarPair } from "../../molecules/fittings";
import { flowerBox } from "../../molecules/flowers";
import { framedWindow } from "../../molecules/windows";

/** Tiny house on wheels: dark stained or painted board walls and a curved roof of the same, a plank door and step, framed windows. */
export function tinyHouse(s: number, seed: number) {
  const g = new THREE.Group(), L = 84 * s, cedar = [PAL.purpleBrown, PAL.rustBrown, PAL.darkAqua][seed % 3]; // dark stained timber, or painted barn red or teal: never a pale yellow
  g.add(box(L + 10, 6, 34, PAL.darkGreyBlue, 0, 14, 0, { metal: true })); // trailer
  [-1, 1].forEach((sd) => [-12, 12].forEach((wx) => { const wh = mesh(new THREE.CylinderGeometry(9, 9, 6, 12), PAL.charcoal); wh.rotation.x = Math.PI / 2; wh.position.set(wx, 9, sd * 18); g.add(wh); }));
  g.add(box(L, 40, 32, cedar, 0, 37, 0, { seed, jitter: 0.04, wood: true }));
  for (let y = 20; y < 57; y += 5) [-1, 1].forEach((sd) => g.add(box(L + 1, 4.4, 1.5, cedar, 0, y, sd * 16.6, { wood: true, jitter: 0.08 }))); // lapped boards
  const roof = mesh(new THREE.CylinderGeometry(18, 18, L + 6, 14), cedar, { seed: seed + 1, wood: true }); roof.rotation.z = Math.PI / 2; roof.scale.set(0.5, 1, 1); roof.position.set(0, 57, 0); g.add(roof); // curved roof, the walls' cedar
  framedWindow(g, -20, 40, 17.4, 20, 16); framedWindow(g, 14, 40, 17.4, 12, 16);
  { const gw = new THREE.Group(); gw.rotation.y = Math.PI / 2; framedWindow(gw, 0, 40, L / 2 + 0.5, 14, 18); g.add(gw); }
  g.add(box(14, 30, 2, PAL.milkChocolate, 32, 31, 17.4, { wood: true })); g.add(box(26, 4, 22, PAL.sepia, 32, 12, 28, { wood: true })); g.add(box(20, 4, 10, PAL.sepia, 32, 6, 42, { wood: true }));
  flowerBox(g, 18, -20, 29, 21, seed);
  solarPair(g, -10, 70, 0, 22);
  return g;
}
