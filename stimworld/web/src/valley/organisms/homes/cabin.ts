/* cabin (organism)
   For: the log cabin.
   Remember: its floor is at height 0, and its front faces along +z. */
import * as THREE from "three";
import { addAt, box, mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { flowerBox } from "../../molecules/flowers";
import { framedWindow } from "../../molecules/windows";

/** A home: a clean log cabin with a painted door and shutters, flower boxes, a smoking chimney, a picket fence, string lights and a garden bed. */
export function cabin(s: number, seed: number) {
  // a real log cabin: round logs stacked and notched at the corners, a log gable, a board roof of the same timber,
  // a brown plank door, framed windows, a stone chimney
  const g = new THREE.Group(), W = 66 * s, D = 56 * s, H = 38 * s, LOG = [PAL.tanBrown, PAL.dirtBrown, PAL.tanBrown, PAL.lightBrown], r = 3.3;
  g.add(box(W - 2, 5, D - 2, PAL.warmGrey, 0, 2.5, 0, { seed, jitter: 0.06 })); // a low stone footing, inside the walls
  g.add(box(W - 6, H, D - 6, PAL.dirtBrown, 0, 5 + H / 2, 0, { wood: true })); // the walls' inside face, so no gaps show between logs
  for (let i = 0; i * r * 1.9 < H; i++) { const y = 5 + r + i * r * 1.9, c = LOG[i % 4];
    [-1, 1].forEach((sd) => {
      const a1 = mesh(new THREE.CylinderGeometry(r, r, W + 10, 7), c, { seed: seed + i, jitter: 0.05, wood: true }); a1.rotation.z = Math.PI / 2; a1.position.set(0, y + (i % 2) * r * 0.95, sd * D / 2); g.add(a1);
      const b1 = mesh(new THREE.CylinderGeometry(r, r, D + 10, 7), c, { seed: seed + i + 9, jitter: 0.05, wood: true }); b1.rotation.x = Math.PI / 2; b1.position.set(sd * W / 2, y + ((i + 1) % 2) * r * 0.95, 0); g.add(b1); }); }
  // gables: logs shortening towards the ridge, at both ends
  const rise = W * 0.32;
  for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6, len = W * (1 - t) + 2; [-1, 1].forEach((sd) => { const lg = mesh(new THREE.CylinderGeometry(r, r, len, 7), LOG[i % 4], { seed: seed + 40 + i, wood: true }); lg.rotation.z = Math.PI / 2; lg.position.set(0, 5 + H + t * rise, sd * D / 2); g.add(lg); }); }
  // the roof: boards of the same timber, overhanging
  const pitch = Math.atan2(rise, W / 2), slope = Math.hypot(W / 2, rise) + 10;
  [-1, 1].forEach((sd) => { const rf = box(slope, 4, D + 16, PAL.tanBrown, sd * (W / 4), 5 + H + rise / 2 + 3, 0, { seed: seed + 7, jitter: 0.05, wood: true }); rf.rotation.z = -sd * pitch; g.add(rf); });
  g.add(box(10, H + rise + 16, 10, PAL.warmGrey, -W * 0.3, 5 + (H + rise + 16) / 2, -D * 0.2)); // stone chimney
  // front: a brown plank door, a framed window either side, a step and a flower box
  g.add(box(18, 30, 3, PAL.milkChocolate, 0, 5 + 15, D / 2 + r + 1, { wood: true }));
  addAt(g, mesh(new THREE.SphereGeometry(1.2, 5, 3), PAL.gold, { glow: true }), 6, 5 + 15, D / 2 + r + 3);
  [-1, 1].forEach((sd) => { framedWindow(g, sd * W * 0.3, 5 + H * 0.55, D / 2 + r + 0.5, 16, 18); flowerBox(g, 18, sd * W * 0.3, 5 + H * 0.55 - 14, D / 2 + r + 5, seed + (sd > 0 ? 1 : 0)); });
  [-1, 1].forEach((sd) => { const gw = new THREE.Group(); gw.rotation.y = sd * Math.PI / 2; framedWindow(gw, 0, 5 + H * 0.55, W / 2 + r + 0.5, 16, 18); g.add(gw); }); // a window in each side
  g.add(box(22 * s, 4, 10, PAL.warmGrey, 0, 2, D / 2 + r + 8));
  for (let i = -5; i <= 5; i++) if (Math.abs(i) > 0) g.add(box(3, 12, 3, PAL.white, i * ((W + 40) / 10), 6, D / 2 + 34, { wood: true, detail: true }));
  [-1, 1].forEach((side) => g.add(box((W + 40) / 2 - 8, 2.5, 2, PAL.white, side * ((W + 40) / 4 + 4), 9, D / 2 + 34, { wood: true, detail: true })));
  return g;
}
