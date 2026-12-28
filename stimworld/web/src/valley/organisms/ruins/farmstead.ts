/* farmstead (organism)
   For: an abandoned farm with its fields, and how it looks once it's reclaimed.
   Remember: both are built at once, and only one is shown. */
import * as THREE from "three";
import { isReclaimed } from "../../world/day";
import { height } from "../../world/hills";
import { place, places } from "../../world/places";
import { hash } from "../../world/random";
import { scene } from "../../world/renderer";
import { at, CLAIMS } from "../../world/streets";
import type { BuiltRuin, Model, RuinSpot, Spot3 } from "../../world/types";
import { flatten } from "../../atoms/merge";
import { addAt, box, mesh } from "../../atoms/mesh";
import { overgrow } from "../../atoms/overgrow";
import { IVY, PAINTS } from "../../atoms/paints";
import { PAL } from "../../atoms/palette";
import { stringLights } from "../../molecules/fittings";
import { flowerBox } from "../../molecules/flowers";
import { gable } from "../../molecules/roofs";
import { ruins } from "./list";

/** The farmhouse, barn and silo, abandoned and reclaimed. */
export function farmBuildings(k: number) {
  const root = new THREE.Group(), wild = new THREE.Group(), kept = new THREE.Group();
  const OLD = [PAL.slate, PAL.slate, PAL.battleshipGrey];
  // farmhouse
  root.add(box(70, 40, 50, OLD[k % 3], 0, 20, 0, { seed: 600 + k, wood: true })); overgrow(wild, 70, 40, 50, 0.7, 600 + k);
  for (let i = 0; i < 3; i++) { root.add(box(12, 14, 3, PAL.charcoal, -22 + i * 22, 24, 26)); root.add(box(12, 14, 3, PAL.charcoal, -22 + i * 22, 24, -26)); }
  root.add(box(14, 24, 3, PAL.charcoal, 20, 12, 26));
  gable(wild, 70, 50, 40, PAL.slate, 610 + k, 0.25); // the old roof, one side slumped
  gable(kept, 70, 50, 40, PAL.reclaim, 615 + k); // mended roofs take their walls' colour
  // barn
  root.add(box(84, 56, 62, OLD[(k + 1) % 3], 120, 28, -24, { seed: 620 + k, wood: true })); overgrow(wild, 84, 56, 62, 0.6, 620 + k, 120, 0, -24);
  root.add(box(30, 40, 3, PAL.charcoal, 120, 20, 8));
  gable(wild, 84, 62, 56, PAL.battleshipGrey, 625 + k, 0.5); wild.children.slice(-2).forEach((r) => (r.position.x += 120, r.position.z -= 24));
  // silo, streaked with rust
  { const si = mesh(new THREE.CylinderGeometry(18, 18, 96, 10), PAL.grey57, { seed: 630 + k }); si.position.set(-70, 48, -34); root.add(si);
    for (let i = 0; i < 4; i++) root.add(box(3, 30 + hash(k, i) * 40, 2, PAL.warmBrown, -70 + Math.cos(i * 1.6) * 18, 60, -34 + Math.sin(i * 1.6) * 18)); }
  // neglect (ivy painted onto the walls), weeds round the yard, a broken cart
  for (let i = 0; i < 12; i++) { const a = hash(k, i + 660) * Math.PI * 2, rr = 70 + hash(k, i + 661) * 70; addAt(wild, mesh(new THREE.IcosahedronGeometry(7 + hash(k, i + 662) * 6, 1), IVY[i % 5], { seed: 663 + i }), 40 + Math.cos(a) * rr, 5, Math.sin(a) * rr).scale.y = 0.7; }
  { const cart = box(34, 8, 20, PAL.slate, -40, 6, 50, { seed: 670 + k }); cart.rotation.z = 0.3; wild.add(cart); }
  // reclaimed: a red barn with a mended roof, cream farmhouse, hay bales, lights and flowers
  kept.add(box(88, 58, 64, PAL.terra, 120, 29, -24, { seed: 680 + k, jitter: 0.08 }));
  kept.add(box(32, 42, 3, PAL.white, 120, 21, 9));
  const kr = new THREE.Group(); gable(kr, 88, 64, 58, PAL.p1, 685 + k); kr.children.forEach((c) => { c.position.x += 120; c.position.z -= 24; }); kept.add(...kr.children);
  kept.add(box(72, 30, 52, PAL.reclaim, 0, 15, 0, { seed: 690 + k, jitter: 0.06 }));
  kept.add(box(14, 22, 3, PAINTS[k % 4], 20, 11, 27));
  for (let i = 0; i < 3; i++) kept.add(box(12, 12, 3, PAL.amber, -22 + i * 22, 24, 27, { glow: true }));
  flowerBox(kept, 30, -12, 15, 30, k * 3);
  stringLights(kept, -40, 160, 34, 34);
  for (let i = 0; i < 4; i++) { const hb = mesh(new THREE.CylinderGeometry(9, 9, 16, 8), PAL.gold, { seed: 695 + i }); hb.rotation.z = Math.PI / 2; hb.position.set(60 + i * 20, 9, 40); kept.add(hb); }
  flatten(root); flatten(wild); flatten(kept);
  root.add(wild, kept);
  return { root, wild, kept };
}

export function farmstead(R: RuinSpot, k: number) {
  const f = R.farm, { root, wild, kept } = farmBuildings(k);
  at(root, R.x, R.z, -2);
  // the fields, in the world's own frame
  const fWild = new THREE.Group(), fKept = new THREE.Group();
  f.fields.forEach(([fx, fz, w, d, ry]: any, fi: any) => {
    const cs = Math.cos(ry), sn = Math.sin(ry), P = (u: number, v: number) => [fx + u * cs - v * sn, fz + u * sn + v * cs];
    const put = (grp: Model, bw: number, bh: number, bd: number, color: string, u: number, v: number, seed: number, lean = 0) => { const [x, z] = P(u, v), m = box(bw, bh, bd, color, x, height(x, z) + bh / 2 - 1, z, { seed, jitter: 0.2 }); m.rotation.y = -ry; m.rotation.z = lean; grp.add(m); };
    const crop = fi % 2 ? [PAL.leaf, PAL.shoot] : [PAL.gold, PAL.gold];
    for (let v = -d / 2 + 15; v < d / 2; v += 30) for (let u = -w / 2 + 40; u < w / 2; u += 80) {
      const h = hash(u + fi * 1000, v);
      if (h > 0.35) put(fWild, 40 + h * 40, 3 + h * 4, 12, h > 0.7 ? PAL.paleOlive : PAL.dullGreen, u + (hash(v, u) - 0.5) * 30, v, 700 + fi); // old furrows, broken up and gone to seed
      put(fKept, 78, 12, 16, crop[Math.floor((v + d) / 30) % 2], u, v, 710 + fi);
    }
    for (let i = 0; i < 10; i++) { const u = (hash(fi, i + 720) - 0.5) * w, v = (hash(fi, i + 721) - 0.5) * d, [x, z] = P(u, v); addAt(fWild, mesh(new THREE.IcosahedronGeometry(9 + hash(fi, i) * 8, 1), IVY[i % 5], { seed: 722 + i }), x, height(x, z) + 6, z).scale.y = 0.75; } // self-sown bushes
    // fences: posts round the edge, half of them gone or leaning; mended with rails once reclaimed
    const per = [];
    for (let u = -w / 2; u <= w / 2; u += 46) per.push([u, -d / 2], [u, d / 2]);
    for (let v = -d / 2 + 46; v < d / 2; v += 46) per.push([-w / 2, v], [w / 2, v]);
    per.forEach(([u, v], i) => { const h = hash(fi * 50 + i, 730);
      if (h > 0.4) put(fWild, 4, 22, 4, PAL.slate, u, v, 731, (h - 0.7) * 1.2);
      put(fKept, 4, 24, 4, PAL.sepia, u, v, 732); });
    [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([a, b]) => { const along = a === 0, L = along ? w : d; for (let t = -L / 2 + 23; t < L / 2; t += 46) put(fKept, along ? 46 : 3, 3, along ? 3 : 46, PAL.dullOrange, along ? t : (a * w) / 2, along ? (b * d) / 2 : t, 733); });
  });
  flatten(fWild); flatten(fKept); scene.add(fWild, fKept);
  R.key = "ruin:" + k;
  const rec: BuiltRuin = { R, root, wild, kept, fWild, fKept, k: isReclaimed(R) ? 1 : 0, claim: [R.x - Math.sign(R.x) * -260, R.z, 420] as Spot3 };
  rec.was = rec.k === 1;
  if (rec.was) CLAIMS.push(rec.claim);
  ruins.push(rec);
  place("ruin:" + k, root, { kind: "", title: R.label, body: () => [], note: "" });
  places["ruin:" + k].ruin = rec;
  return rec;
}
