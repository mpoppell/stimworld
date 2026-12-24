/* containerHome (organism)
   For: the home made of shipping containers.
   Remember: its floor is at height 0, and its front faces along +z. */
import * as THREE from "three";
import { bakeInto } from "../../atoms/merge";
import { addAt, box, mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { framedWindow } from "../../molecules/windows";

/** Shipping-container home: salvaged containers in real container paint (rust red, container blue, deep green, grey,
    white-grey), never a warm yellow or a timber brown; corrugated steel, stacked
    and offset; framed windows cut into the sides, a glazed end, an entrance with a door, step and canopy, a roof garden. */
export function containerHome(s: number, seed: number) {
  const g = new THREE.Group(), C = [PAL.darkMauve, PAL.duskyBlue, PAL.pine, PAL.grey45, PAL.grey64]; // painted steel: rust red, container blue, green, grey, white-grey
  const stack = [[0, 0, 0, 0], [16, 1, 0.5, 1], [-12, 2, -0.15, 2]].slice(0, s > 1 ? 3 : 2);
  stack.forEach(([dx, lvl, ry, i]) => { const c = new THREE.Group(), colr = C[(seed + i) % 5];
    c.add(box(96, 30, 30, colr, 0, 15, 0, { seed: seed + i, jitter: 0.05, metal: true }));
    c.add(box(2, 24, 26, PAL.pureWhite, 49, 15, 0, { glass: true })); c.add(box(3, 28, 30, PAL.darkGreyBlue, 49.5, 15, 0, { jitter: 0 })); // glazed end in a dark frame
    framedWindow(c, -14, 17, 15, 24, 14, false, PAL.darkGreyBlue); framedWindow(c, 22, 17, 15, 16, 14, false, PAL.darkGreyBlue);
    c.position.set(dx, lvl * 30, 0); c.rotation.y = ry; bakeInto(g, c); });
  // the entrance: a glazed door in the ground-floor container, a timber step and a canopy
  g.add(box(16, 26, 2, PAL.pureWhite, -36, 14, 16, { glass: true })); g.add(box(20, 30, 2, PAL.darkGreyBlue, -36, 15, 15.4));
  g.add(box(30, 4, 16, PAL.sepia, -36, 2, 26, { wood: true })); const can = box(28, 2, 14, PAL.darkGreyBlue, -36, 33, 22); can.rotation.x = -0.2; g.add(can);
  g.add(box(70, 3, 26, C[(seed + stack.length - 1) % 5], -4, 31 * stack.length + 1, 0, { seed: seed + 8, metal: true }));
  for (let i = 0; i < 3; i++) addAt(g, mesh(new THREE.IcosahedronGeometry(6, 1), PAL.leaf, { seed: seed + 12 + i }), -24 + i * 20, 31 * stack.length + 7, 8);
  [-1, 1].forEach((sd) => { const pv = box(24, 3, 12, PAL.deepTeal, -4 + sd * 14, 31 * stack.length + 10, -6, { jitter: 0.05 }); pv.rotation.x = -0.5; g.add(pv); });
  g.add(box(60, 4, 34, PAL.sepia, 38, 2, 34, { seed: seed + 9, wood: true })); // deck
  return g;
}
