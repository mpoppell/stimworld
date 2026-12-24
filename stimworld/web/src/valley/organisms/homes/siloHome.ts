/* siloHome (organism)
   For: the grain silo turned into a home.
   Remember: its floor is at height 0, and its front faces along +z. */
import * as THREE from "three";
import { addAt, box, mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { framedWindow } from "../../molecules/windows";

/** Silo conversion: a galvanised corrugated-steel grain silo made into a home: cut-in framed windows, a timber door and
    wrap-round balcony, a steel roof and cupola of the same metal. */
export function siloHome(s: number, seed: number) {
  const g = new THREE.Group(), H = 120 * s, R0 = 32, steel = PAL.grey57;
  const body = mesh(new THREE.CylinderGeometry(R0, R0, H, 24), steel, { seed, jitter: 0.03, metal: true }); body.position.y = H / 2; (body.material as THREE.MeshLambertMaterial).map && (body.geometry.attributes.uv.array.forEach((v, i, a) => { if (i % 2 === 0) a[i] = v * 6; })); g.add(body);
  for (let i = 1; i < 6; i++) addAt(g, mesh(new THREE.TorusGeometry(R0 + 0.6, 1.2, 4, 28), PAL.grey49b, { jitter: 0 }), 0, (i * H) / 6, 0).rotation.x = Math.PI / 2;
  addAt(g, mesh(new THREE.ConeGeometry(R0 + 4, 26, 24), steel, { seed: seed + 1, metal: true }), 0, H + 13, 0);
  addAt(g, mesh(new THREE.CylinderGeometry(7, 7, 12, 8), steel, { metal: true }), 0, H + 31, 0); addAt(g, mesh(new THREE.ConeGeometry(10, 10, 8), steel, { metal: true }), 0, H + 42, 0);
  for (let f = 0; f < 3; f++) for (let i = 0; i < 3; i++) { const a = -0.9 + i * 0.9 + f * 0.3, wg = new THREE.Group(); wg.rotation.y = a; framedWindow(wg, 0, 22 + f * (H / 3.2), R0 - 0.5, 14, 20); g.add(wg); }
  addAt(g, mesh(new THREE.CylinderGeometry(R0 + 14, R0 + 14, 4, 24, 1, false, -1.4, 2.8), PAL.sepia, { wood: true }), 0, H * 0.55, 0); // balcony
  addAt(g, mesh(new THREE.TorusGeometry(R0 + 14, 1.2, 4, 24, 2.8), PAL.milkChocolate), 0, H * 0.55 + 10, 0).rotation.set(Math.PI / 2, 0, -1.4 + Math.PI / 2);
  g.add(box(16, 30, 3, PAL.milkChocolate, 0, 15, R0 + 0.5, { wood: true })); g.add(box(24, 3, 12, PAL.warmGrey, 0, 1.5, R0 + 6)); // timber door and a stone step
  return g;
}
