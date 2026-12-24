/* tower (organism)
   For: the timber tower.
   Remember: its floor is at height 0, and its front faces along +z. */
import * as THREE from "three";
import { addAt, box, mesh } from "../../atoms/mesh";
import { DARKWOOD, GLASS, PAINTS } from "../../atoms/paints";
import { PAL } from "../../atoms/palette";

/** A timber-framed tower: glass storeys in a wooden frame, planters on every floor, a roof garden and a small wind turbine. */
export function tower(s: number, seed: number) {
  const g = new THREE.Group(), floors = 2 + (s > 1.1 ? 1 : 0) + (s > 1.5 ? 1 : 0), F = 44, W = 66;
  for (let f = 0; f < floors; f++) {
    const y = f * F, w = W - f * 6;
    g.add(box(w + 14, 5, w + 14, PAL.sepia, 0, y + 2.5, 0, { seed: seed + f, wood: true }));
    g.add(box(w - 6, F - 5, w - 6, GLASS, 0, y + 5 + (F - 5) / 2, 0, { seed: seed + f * 3, jitter: 0.1 }));
    for (let q = 0; q < 4; q++) { const gw = new THREE.Group(); gw.rotation.y = (q * Math.PI) / 2; [-1, 0, 1].forEach((c) => gw.add(box(2.4, F - 5, 2.4, PAL.milkChocolate, c * (w - 6) / 3, y + 5 + (F - 5) / 2, (w - 6) / 2 + 1, { wood: true, detail: true }))); gw.add(box(w - 6, 2.4, 2.4, PAL.milkChocolate, 0, y + F * 0.55, (w - 6) / 2 + 1, { wood: true, detail: true })); g.add(gw); } // glazing bars
    [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]].forEach(([a, b]) => g.add(box(5, F - 5, 5, DARKWOOD, (a * w) / 2, y + 5 + (F - 5) / 2, (b * w) / 2, { wood: true })));
    g.add(box(w + 14, 8, 8, PAL.sepia, 0, y + 9, (w + 14) / 2 - 4));
    for (let k = 0; k < 3; k++) addAt(g, mesh(new THREE.IcosahedronGeometry(6, 1), k % 2 ? PAL.leaf : PAL.moss, { seed: seed + f * 7 + k }), -w / 3 + (k * w) / 3, y + 16, (w + 14) / 2 - 4);
  }
  const top = floors * F;
  g.add(box(W - floors * 6 + 8, 6, W - floors * 6 + 8, PAL.sepia, 0, top + 3, 0, { seed: seed + 50, wood: true })); // roof deck, the frame's own timber
  g.add(box(3, 40, 3, PAL.white, W / 4, top + 26, -W / 4));
  // bunting from the turbine mast to the front corner, a striped awning and lanterns by the door
  for (let i = 0; i < 7; i++) { const t = i / 7, fl = mesh(new THREE.ConeGeometry(3.4, 7, 3), PAINTS[(seed + i) % 4], { seed: seed + i, jitter: 0 }); fl.rotation.x = Math.PI; addAt(g, fl, W / 4 - t * (W / 4 + W / 2 - 6), top + 40 - t * 36 - Math.sin(t * Math.PI) * 6, -W / 4 + t * (W / 4 + W / 2 - 6)); }
  for (let i = 0; i < 4; i++) { const aw = box(W / 4, 2, 16, i % 2 ? PAL.lightPeach : PAL.lightMaroon, -W * 0.375 + i * (W / 4), F - 8, W / 2 + 12); aw.rotation.x = 0.35; g.add(aw); } // a canvas awning
  [-1, 1].forEach((sd) => addAt(g, mesh(new THREE.SphereGeometry(2.6, 5, 3), PAL.gold, { glow: true }), sd * 14, 26, W / 2 + 10));
  for (let b = 0; b < 3; b++) { const blade = box(2, 20, 6, PAL.white, 0, 10, 0); const hub = new THREE.Group(); hub.add(blade); hub.rotation.z = (b * Math.PI * 2) / 3; hub.position.set(W / 4, top + 46, -W / 4 + 3); hub.userData.spin = true; g.add(hub); }
  return g;
}
