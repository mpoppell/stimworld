/* aFrame (organism)
   For: the A-frame home.
   Remember: its floor is at height 0, and its front faces along +z. */
import * as THREE from "three";
import { addAt, box, mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { framedWindow } from "../../molecules/windows";

/** A-frame home: a two-storey A-frame big enough to live in: a timber front with a door, windows on both floors and a
    glazed gable, a deck and steps, a loft balcony, a chimney, solar on one pitch and a small lean-to greenhouse. */
export function aFrame(s: number, seed: number) {
  const g = new THREE.Group(), B = 130 * s, H = 130 * s, D = 120 * s, wall = PAL.tanBrown, pitch = Math.atan2(H, B / 2), side = Math.hypot(B / 2, H);
  [-1, 1].forEach((sd) => { const rf = box(side + 12, 6, D + 12, wall, sd * B / 4, H / 2 + 3, 0, { seed: seed + sd, jitter: 0.04, wood: true }); rf.rotation.z = -sd * pitch; g.add(rf); });
  // the two gable ends: timber triangles, the front one with a glazed top and a loft balcony
  const tri = new THREE.Shape(); tri.moveTo(-B / 2, 0); tri.lineTo(B / 2, 0); tri.lineTo(0, H); tri.closePath();
  [-1, 1].forEach((sd) => { const gm = mesh(new THREE.ExtrudeGeometry(tri, { depth: 4, bevelEnabled: false }), PAL.dirtBrown, { seed: seed + 5, wood: true }); gm.position.z = sd * D / 2 - 2; g.add(gm); });
  const top = new THREE.Shape(); top.moveTo(-B * 0.26, H * 0.48); top.lineTo(B * 0.26, H * 0.48); top.lineTo(0, H * 0.9); top.closePath();
  const gl = mesh(new THREE.ExtrudeGeometry(top, { depth: 2, bevelEnabled: false }), PAL.pureWhite, { glass: true }); gl.position.z = D / 2 + 2; g.add(gl);
  [[-0.13, 0.5, 0.13, 0.8], [0.13, 0.5, -0.13, 0.8]].forEach(() => {}); g.add(box(3, H * 0.42, 3, PAL.milkChocolate, 0, H * 0.69, D / 2 + 4, { wood: true })); g.add(box(B * 0.5, 3, 3, PAL.milkChocolate, 0, H * 0.48, D / 2 + 4, { wood: true }));
  g.add(box(20, 34, 3, PAL.milkChocolate, 0, 17, D / 2 + 3, { wood: true })); // front door
  [-1, 1].forEach((sd) => framedWindow(g, sd * B * 0.24, 24, D / 2 + 2.5, 18, 22));
  // loft balcony across the front
  g.add(box(B * 0.56, 4, 20, PAL.sepia, 0, H * 0.44, D / 2 + 12, { wood: true })); g.add(box(B * 0.56, 3, 2, PAL.milkChocolate, 0, H * 0.44 + 12, D / 2 + 21, { wood: true }));
  for (let i = 0; i <= 6; i++) g.add(box(2, 12, 2, PAL.milkChocolate, -B * 0.28 + (i * B * 0.56) / 6, H * 0.44 + 6, D / 2 + 21));
  // a deck and steps
  g.add(box(B * 0.7, 5, 26, PAL.sepia, 0, 2.5, D / 2 + 15, { wood: true })); for (let i = 0; i < 2; i++) g.add(box(24, 3, 8, PAL.sepia, 0, 1.5 - i, D / 2 + 32 + i * 7, { wood: true }));
  // solar on one pitch, a chimney, a dormer window on the other
  const pv = box(side * 0.55, 2, D * 0.6, PAL.deepTeal, -B / 4 - 3, H / 2 + 8, -D * 0.1, { jitter: 0.03 }); pv.rotation.z = Math.PI / 2 - pitch; g.add(pv);
  g.add(box(12, 40, 12, PAL.warmGrey, B * 0.16, H * 0.72, -D * 0.25));
  // a lean-to greenhouse along one side, with beds inside
  const gh = new THREE.Group(); gh.position.set(B / 2 + 6, 0, 0);
  gh.add(box(34, 30, D * 0.6, PAL.pureWhite, 14, 15, 0, { glass: true, clear: true })); for (let i = 0; i < 5; i++) gh.add(box(2.5, 31, 2.5, PAL.milkChocolate, 31, 15.5, -D * 0.3 + (i * D * 0.6) / 4, { wood: true }));
  for (let i = 0; i < 4; i++) addAt(gh, mesh(new THREE.IcosahedronGeometry(5, 0), [PAL.leaf, PAL.raspberry, PAL.moss, PAL.gold][i % 4], { jitter: 0.2 }), 12, 6, -D * 0.22 + i * D * 0.15);
  g.add(gh);
  return g;
}
