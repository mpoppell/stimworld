/* earthship (organism)
   For: the earthship, dug into a bank with glass along the front.
   Remember: its floor is at height 0, and its front faces along +z. */
import * as THREE from "three";
import { GLOW } from "../../atoms/materials";
import { addAt, box, mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { framedWindow, roundWin } from "../../molecules/windows";

/** Earthship: timber-built rooms dug into the slope behind, a sloping solar canopy over the sunny front deck (shade, not
    a greenhouse), a band of bottle windows, a water cistern. Roof boards match the walls. */
export function earthship(s: number, seed: number) {
  const g = new THREE.Group(), W = 120 * s, D = 54, H = 42, wall = PAL.tanBrown;
  g.add(box(W, H, D, wall, 0, H / 2, -14, { seed, jitter: 0.05, wood: true }));
  for (let y = 4; y < H; y += 7) g.add(box(W + 2, 6, 2, [PAL.tanBrown, PAL.dirtBrown][Math.round(y / 7) % 2], 0, y, -14 + D / 2 + 1.2, { wood: true })); // boards on the front wall
  g.add(box(W + 12, 6, D + 12, wall, 0, H + 3, -14, { wood: true })); // roof boards, the same timber
  g.add(box(18, 30, 3, PAL.milkChocolate, -W * 0.3, 15, -14 + D / 2 + 3, { wood: true })); // the door
  for (let i = 0; i < 3; i++) framedWindow(g, -W * 0.05 + i * 26, 24, -14 + D / 2 + 2.4, 18, 20);
  for (let i = 0; i < 10; i++) roundWin(g, 2.2, W * 0.25 + (i % 5) * 6, 10 + Math.floor(i / 5) * 6, -14 + D / 2 + 2.6, [PAL.bluegrey, PAL.spring, PAL.gold, PAL.plum][i % 4]).material = GLOW; // a band of bottle windows
  // the solar canopy: panels on a timber frame shading the deck
  g.add(box(W, 4, 40, PAL.sepia, 0, 2, 34, { wood: true }));
  const canopy = new THREE.Group(); canopy.position.set(0, H - 6, 34); canopy.rotation.x = 0.32;
  for (let i = 0; i < 5; i++) canopy.add(box(W / 5 - 3, 3, 46, PAL.deepTeal, -W / 2 + (i + 0.5) * (W / 5), 0, 0, { jitter: 0.04 }));
  canopy.add(box(W + 4, 3, 3, PAL.milkChocolate, 0, -2, 23, { wood: true })); g.add(canopy);
  [-1, 0, 1].forEach((c) => g.add(box(4, H - 14, 4, PAL.milkChocolate, c * W * 0.45, (H - 14) / 2, 54, { wood: true })));
  addAt(g, mesh(new THREE.CylinderGeometry(14, 14, 26, 12), PAL.grey49b, { metal: true }), W / 2 + 18, 13, -20); // water cistern
  return g;
}
