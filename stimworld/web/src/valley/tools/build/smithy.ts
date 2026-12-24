/* smithy (tool)
   For: the smithy, the biggest of the things you can place.
   Remember: it's a model like any other. */
import * as THREE from "three";
import { addAt, box, mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { chimney, stringLights } from "../../molecules/fittings";

/* the workshop: a solarpunk smithy. Open-fronted timber frame on a stone base, a stone forge with glowing coals and a
   smoking chimney, an anvil and quench trough out front, tools racked on the back wall, a sawtooth roof of solar
   panels with a planted edge, and a hanging sign with a hammer and a cog so it reads as a workshop from outside. */
export function smithy() {
  const g = new THREE.Group(), W = 132, D = 86, H = 56, wood = { wood: true }, metal = { metal: true }, STONE = PAL.grey57, TIMBER = PAL.milkChocolate;
  g.add(box(W + 8, 5, D + 8, STONE, 0, 2.5, 0, { seed: 1 }));                                 // stone floor
  g.add(box(W, 26, 8, STONE, 0, 18, -D / 2, { seed: 2 })); g.add(box(W, H - 31, 6, PAL.tanBrown, 0, 31 + (H - 31) / 2, -D / 2, { ...wood, seed: 3 })); // back wall: stone below, boards above
  g.add(box(8, 26, D, STONE, -W / 2, 18, 0, { seed: 4 })); g.add(box(6, H - 31, D, PAL.tanBrown, -W / 2, 31 + (H - 31) / 2, 0, { ...wood, seed: 5 })); // the forge end, closed
  [[-W / 2, D / 2], [-W / 6, D / 2], [W / 6, D / 2], [W / 2, D / 2], [W / 2, 0], [W / 2, -D / 2]].forEach(([x, z], i) => g.add(box(7, H, 7, TIMBER, x, H / 2 + 5, z, { ...wood, seed: 10 + i }))); // open front on posts
  g.add(box(W + 10, 6, 7, TIMBER, 0, H + 5, D / 2, wood)); g.add(box(7, 6, D + 10, TIMBER, W / 2, H + 5, 0, wood));   // beams
  // sawtooth roof: three bays, each with a steep face of solar panels towards the sun and a short planted back
  for (let i = 0; i < 3; i++) { const z0 = -D / 2 + (i + 0.5) * (D / 3), bay = new THREE.Group(); bay.position.set(0, H + 9, z0);
    const pv = box(W + 6, 2.5, D / 3 + 4, PAL.darkSlateBlue, 0, 7, 0, metal); pv.rotation.x = -0.42; bay.add(pv);
    for (let x = -W / 2 + 12; x < W / 2; x += 21) { const cell = box(19, 0.8, D / 3 - 3, PAL.stormyBlue, x, 8.6, 0, { glass: true }); cell.rotation.x = -0.42; bay.add(cell); }
    bay.add(box(W + 6, 14, 3, TIMBER, 0, 7, D / 6 + 1, wood)); g.add(bay); }
  for (let x = -W / 2 + 6; x < W / 2; x += 11) addAt(g, mesh(new THREE.IcosahedronGeometry(5.5, 0), x % 3 ? PAL.flatGreen : PAL.asparagus, { seed: x }), x, H + 11, D / 2 + 2); // a planted edge along the front
  // the forge: a stone hearth with glowing coals, a hood, and a chimney through the roof
  g.add(box(34, 24, 30, PAL.grey50b, -W / 2 + 24, 17, -D / 2 + 22, { seed: 30 }));
  g.add(box(24, 3, 20, PAL.pastelOrange, -W / 2 + 24, 30.5, -D / 2 + 22, { glow: true }));
  g.add(box(38, 8, 34, PAL.grey24, -W / 2 + 24, 47, -D / 2 + 22, metal));
  g.add(box(12, 50, 12, PAL.dustyRose, -W / 2 + 24, 76, -D / 2 + 22, { seed: 31 })); chimney(g, -W / 2 + 24, 99, -D / 2 + 22, 33);
  // the anvil on its stump, a quench trough, barrels, and a workbench with tools on the back wall
  g.add(box(10, 14, 10, PAL.reddyBrown, -12, 12, 18, wood)); g.add(box(20, 6, 8, PAL.grey24, -12, 22, 18, metal)); g.add(box(7, 4, 5, PAL.grey24, -25, 22, 18, metal));
  g.add(box(28, 10, 12, TIMBER, 20, 10, 26, wood)); g.add(box(25, 1, 9, PAL.lightGreyBlue, 20, 15.2, 26, { glass: true, clear: true }));
  [[48, 30], [56, 18]].forEach(([x, z], i) => addAt(g, mesh(new THREE.CylinderGeometry(6, 6, 15, 10), PAL.cinnamon, { ...wood, seed: 40 + i }), x, 12.5, z));
  g.add(box(46, 3, 14, PAL.cinnamon, 18, 22, -D / 2 + 12, wood)); [[0, -D / 2 + 8], [36, -D / 2 + 8], [0, -D / 2 + 16], [36, -D / 2 + 16]].forEach(([x, z]) => g.add(box(3, 18, 3, TIMBER, x, 13, z, wood)));
  g.add(box(60, 18, 2, PAL.tanBrown, 18, 40, -D / 2 + 5, wood));
  for (let i = 0; i < 5; i++) { const x = -6 + i * 12; g.add(box(1.6, 12, 1.6, PAL.reddyBrown, x, 40, -D / 2 + 7)); g.add(box(i % 2 ? 7 : 4, 3, 2.4, PAL.grey24, x, 46, -D / 2 + 7, metal)); } // hammers and tongs
  // the sign: a wide timber board over the open front, painted with a cog and a hammer, so it reads as a workshop
  const sy = H - 4, sz = D / 2 + 6.5;
  g.add(box(64, 20, 2.5, PAL.gold, 0, sy, sz, { ...wood, seed: 50 })); g.add(box(68, 3, 3.5, TIMBER, 0, sy + 11.5, sz, wood)); g.add(box(68, 3, 3.5, TIMBER, 0, sy - 11.5, sz, wood));
  const cog = mesh(new THREE.CylinderGeometry(6.8, 6.8, 1.4, 12), PAL.grey24, metal); cog.rotation.x = Math.PI / 2; addAt(g, cog, -14, sy, sz + 1.6);
  addAt(g, mesh(new THREE.CylinderGeometry(2.4, 2.4, 1.6, 8), PAL.gold), -14, sy, sz + 2.2).rotation.x = Math.PI / 2;
  for (let i = 0; i < 10; i++) { const a2 = (i / 10) * Math.PI * 2, t = box(2.8, 2.8, 1.4, PAL.grey24, -14 + Math.cos(a2) * 8, sy + Math.sin(a2) * 8, sz + 1.6, metal); t.rotation.z = a2; g.add(t); }
  const handle = box(2.4, 17, 1.4, PAL.reddyBrown, 12, sy - 1, sz + 1.6, wood); handle.rotation.z = -0.6; g.add(handle);
  const head = box(10, 4.6, 1.8, PAL.grey18, 16.8, sy + 5.6, sz + 1.9, metal); head.rotation.z = -0.6; g.add(head);
  stringLights(g, -W / 2, W / 2, H - 16, D / 2 + 4);
  g.scale.setScalar(1.35); // a big building: bigger than a home
  return g;
}
