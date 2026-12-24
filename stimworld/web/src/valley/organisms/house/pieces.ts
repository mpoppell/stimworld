/* pieces (organism)
   For: the models of the house's furniture, from your photos.
   Remember: each is a named piece that Edit furniture can move, resize and turn. furniture keeps where they've gone. */
import * as THREE from "three";
import type { Model } from "../../world/types";
import { addAt, box, mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { placePiece } from "./furniture";
import { shapes } from "./shapes";

export function buildPieces(floors: Model[], S: number, cut: boolean, plan: boolean) {
  const { rect, cyl } = shapes(S);
  const G0 = floors[0], G1 = floors[1], CAB = PAL.mushroom, TOP = PAL.grey88, pieces: any[] = [];
  const piece = (G: Model, id: string, name: string, fn: (g: THREE.Group) => void) => { const inner = new THREE.Group(); fn(inner); const bb = new THREE.Box3().setFromObject(inner), c = bb.getCenter(new THREE.Vector3());
    const outer = new THREE.Group(); outer.position.set(c.x, 0, c.z); inner.position.set(-c.x, 0, -c.z); outer.add(inner);
    outer.userData.piece = { id, name, base: [c.x, c.z], size: [(bb.max.x - bb.min.x) / S, (bb.max.z - bb.min.z) / S], S }; placePiece(outer); G.add(outer); pieces.push(outer); return outer; };
  // kitchen
  piece(G0, "fridge", "Fridge", (g: any) => rect(g, 5.6, 0.16, 6.18, 0.8, 0, cut ? 1.3 : 1.75, PAL.grey94));
  piece(G0, "bench-back", "Kitchen bench (back)", (g: any) => { rect(g, 6.2, 0.16, 8.08, 0.75, 0, 0.9, CAB); rect(g, 6.2, 0.14, 8.08, 0.77, 0.9, 0.04, TOP); rect(g, 6.9, 0.2, 7.4, 0.6, 0.9, 0.05, PAL.grey57, { metal: true }); if (!cut && !plan) rect(g, 6.2, 0.16, 8.08, 0.5, 1.5, 0.7, CAB); });
  piece(G0, "bench-side", "Kitchen bench (cooktop)", (g: any) => { rect(g, 7.5, 0.75, 8.08, 2.2, 0, 0.9, CAB); rect(g, 7.48, 0.75, 8.1, 2.2, 0.9, 0.04, TOP); rect(g, 7.6, 0.85, 8.0, 1.45, 0.94, 0.02, PAL.darkGreyBlue); });
  // lounge
  const COUCH = PAL.spruce;
  piece(G0, "couch", "Couch", (g: any) => { rect(g, 4.75, 3.7, 5.6, 5.7, 0, 0.42, COUCH); rect(g, 4.75, 3.7, 4.98, 5.7, 0.42, 0.42, COUCH); rect(g, 4.75, 3.7, 5.6, 3.9, 0.42, 0.22, COUCH); rect(g, 4.75, 5.5, 5.6, 5.7, 0.42, 0.22, COUCH); });
  piece(G0, "ottoman", "Ottoman", (g: any) => rect(g, 5.75, 3.55, 6.35, 4.2, 0, 0.42, PAL.terraCotta));
  piece(G0, "table", "Dining table", (g: any) => { rect(g, 6.0, 5.85, 7.1, 6.75, 0.72, 0.05, PAL.tanBrown, { wood: true }); [[6.05, 5.9], [7.0, 5.9], [6.05, 6.65], [7.0, 6.65]].forEach(([x, z]) => rect(g, x, z, x + 0.06, z + 0.06, 0, 0.72, PAL.milkChocolate, { wood: true })); });
  [[6.25, 5.5], [6.85, 5.5], [5.75, 6.3], [7.35, 6.0]].forEach(([x, z], k) => piece(G0, "chair-" + (k + 1), "Dining chair " + (k + 1), (g: any) => rect(g, x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 0.45, PAL.dirtBrown, { wood: true })));
  piece(G0, "bookcase", "Bookcase", (g: any) => rect(g, 7.6, 6.65, 8.05, 6.98, 0, cut ? 1.0 : 1.8, PAL.tanBrown, { wood: true }));
  piece(G0, "pots", "Pot plants", (g: any) => { for (let q = 0; q < 3; q++) addAt(g, mesh(new THREE.IcosahedronGeometry(0.18 * S, 0), [PAL.emerald, PAL.dullGreen, PAL.teal][q], { jitter: 0.2 }), (5.2 + q * 0.3) * S, 0.25 * S, 6.85 * S); });
  // laundry
  piece(G0, "washer", "Washing machine", (g: any) => rect(g, 3.7, 2.3, 4.32, 2.98, 0, 0.85, PAL.grey94));
  // garage
  piece(G0, "shelf-metal", "Metal shelving", (g: any) => rect(g, 0.15, 0.4, 0.6, 6.4, 0, cut ? 1.0 : 2.0, PAL.darkGreyBlue));
  piece(G0, "shelf-timber", "Timber shelves", (g: any) => rect(g, 3.05, 0.4, 3.5, 4.8, 0, cut ? 1.0 : 2.0, PAL.dirtBrown, { wood: true }));
  piece(G0, "garage-table", "Charging table", (g: any) => { rect(g, 2.6, 5.35, 3.35, 5.95, 0.74, 0.03, PAL.grey94); [[2.62, 5.37], [3.3, 5.37], [2.62, 5.9], [3.3, 5.9]].forEach(([x, z]) => rect(g, x, z, x + 0.04, z + 0.04, 0, 0.74, PAL.white)); });
  piece(G0, "bike", "Bicycle", (g: any) => { const b = new THREE.Group(); [[0, 0], [1.05, 0]].forEach(([x]) => { const w = mesh(new THREE.TorusGeometry(0.33 * S, 0.035 * S, 5, 18), PAL.eggplant, { jitter: 0 }); w.position.set(x * S, 0.35 * S, 0); b.add(w); });
    [[0.25, 0.55, 0.62, -0.5], [0.75, 0.58, 0.55, 0.45], [0.52, 0.75, 0.6, 0], [0.55, 0.45, 0.85, 1.57]].forEach(([x, y, l, r]) => { const t2 = box(l * S, 0.04 * S, 0.04 * S, PAL.eggplant, x * S, y * S, 0); t2.rotation.z = r; b.add(t2); });
    rect(b, 0.78, -0.05, 0.98, 0.05, 0.86, 0.05, PAL.eggplant); rect(b, -0.05, -0.25, 0.05, 0.25, 0.95, 0.04, PAL.eggplant);
    b.rotation.y = Math.PI / 2 + 0.25; b.position.set(1.7 * S, 0, 4.6 * S); g.add(b); });
  // your bedroom
  piece(G1, "bed", "Bed", (g: any) => { rect(g, 5.65, 3.05, 7.15, 5.05, 0, 0.45, PAL.grey94); rect(g, 5.6, 3.05, 7.2, 4.6, 0.45, 0.1, PAL.marine); rect(g, 5.75, 4.6, 7.05, 4.95, 0.45, 0.12, PAL.lavender); });
  piece(G1, "bedside", "Bedside table", (g: any) => rect(g, 4.98, 4.6, 5.5, 5.05, 0, 0.5, PAL.tanBrown, { wood: true }));
  piece(G1, "drawers", "Chest of drawers", (g: any) => rect(g, 7.6, 0.9, 8.05, 1.75, 0, 1.1, PAL.cement, { wood: true }));
  piece(G1, "robe", "Wardrobe", (g: any) => rect(g, 5.98, 0.15, 8.05, 0.72, 0, cut ? 1.05 : 2.4, PAL.lightGrey));
  // Cosy
  piece(G1, "desk", "Desk and monitor", (g: any) => { rect(g, 0.15, 4.4, 0.95, 6.3, 0.73, 0.04, PAL.eggplant); [[0.2, 4.45], [0.85, 4.45], [0.2, 6.2], [0.85, 6.2]].forEach(([x, z]) => rect(g, x, z, x + 0.05, z + 0.05, 0, 0.73, PAL.grey94)); rect(g, 0.35, 4.75, 0.45, 5.95, 0.77, 0.42, PAL.eggplant); });
  piece(G1, "desk-chair", "Desk chair", (g: any) => { rect(g, 1.15, 5.05, 1.7, 5.6, 0, 0.48, PAL.eggplant); rect(g, 1.55, 5.05, 1.7, 5.6, 0.48, 0.7, PAL.eggplant); });
  piece(G1, "futon", "Floor futon", (g: any) => rect(g, 1.15, 2.7, 2.95, 4.25, 0, 0.28, PAL.grey31));
  piece(G1, "lap-table", "Lap table", (g: any) => rect(g, 1.6, 4.35, 2.25, 4.7, 0.3, 0.03, PAL.sandstone));
  piece(G1, "pouf", "Pouf", (g: any) => cyl(g, 3.1, 4.75, 0, 0.36, 0.4, PAL.grey31));
  piece(G1, "projector-stand", "Projector stand", (g: any) => rect(g, 0.3, 2.85, 0.6, 3.15, 0, 1.0, PAL.darkGreyBlue));
  // bathroom
  piece(G1, "vanity", "Vanity", (g: any) => rect(g, 0.2, 0.2, 1.0, 0.75, 0, 0.85, PAL.grey94));
  piece(G1, "shower", "Shower", (g: any) => rect(g, 0.2, 1.4, 1.2, 2.4, 0, 0.05, PAL.water2));
  piece(G1, "toilet", "Toilet", (g: any) => cyl(g, 2.1, 2.1, 0, 0.2, 0.42, PAL.pureWhite));
  return pieces;
}
