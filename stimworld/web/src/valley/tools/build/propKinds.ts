/* propKinds (tool)
   For: the things you can place, such as a bench, a well or a market.
   Remember: PROPS has each one's name, price and size. */
import * as THREE from "three";
import { height } from "../../world/hills";
import { hash } from "../../world/random";
import type { Model } from "../../world/types";
import { LIT } from "../../atoms/materials";
import { bake, concat } from "../../atoms/merge";
import { addAt, box, mesh } from "../../atoms/mesh";
import { FLOWERS } from "../../atoms/paints";
import { PAL } from "../../atoms/palette";
import { bush, tree } from "../../molecules/tree";
import { smithy } from "./smithy";

const bakedProp = (fn: () => void) => { const n0 = bake.length; fn(); const g = concat(bake.splice(n0)); g.translate(0, -height(0, 0), 0); const m = new THREE.Mesh(g, LIT); m.castShadow = m.receiveShadow = true; const w = new THREE.Group(); w.add(m); return w; };
const treeSeed = (want: number, autumn?: boolean) => { for (let k = 0; k < 500; k++) if (Math.floor(hash(k, 7) * 4) === want && (autumn === undefined || (hash(k, 8) > 0.72) === autumn)) return k; return 0; };
const grouped = (...ms: Model[]) => { const g = new THREE.Group(); ms.forEach((m) => g.add(m)); return g; };
export const PROP_MODELS: Record<string, () => THREE.Group> = {
  oak: () => bakedProp(() => tree(0, 0, 1, treeSeed(0))), birch: () => bakedProp(() => tree(0, 0, 1, treeSeed(1))), maple: () => bakedProp(() => tree(0, 0, 1, treeSeed(2, true))),
  bush: () => bakedProp(() => bush(0, 0, 1, 4)),
  lamp: () => grouped(box(3, 46, 3, PAL.grey24, 0, 23, 0, { metal: true }), box(12, 3, 12, PAL.grey24, 0, 47, 0, { metal: true }), addAt(new THREE.Group(), mesh(new THREE.SphereGeometry(3.4, 8, 6), PAL.sandy, { glow: true }), 0, 43, 0)),
  bench: () => grouped(box(32, 3, 11, PAL.cinnamon, 0, 9, 0, { wood: true }), box(32, 9, 3, PAL.cinnamon, 0, 16, -5, { wood: true }), box(3, 9, 10, PAL.grey24, -13, 4.5, 0, { metal: true }), box(3, 9, 10, PAL.grey24, 13, 4.5, 0, { metal: true })),
  planter: () => { const g = grouped(box(26, 10, 26, PAL.sepia, 0, 5, 0, { wood: true }), box(23, 2, 23, PAL.reddyBrown, 0, 10, 0)); for (let i = 0; i < 6; i++) addAt(g, mesh(new THREE.IcosahedronGeometry(4.2, 0), i % 2 ? FLOWERS[i % 5] : PAL.flatGreen, { seed: i }), -7 + (i % 3) * 7, 13, -5 + Math.floor(i / 3) * 10); return g; },
  fence: () => { const g = new THREE.Group(); for (let x = -30; x <= 30; x += 15) g.add(box(3, 16, 3, PAL.cinnamon, x, 8, 0, { wood: true })); g.add(box(62, 2.5, 2, PAL.tanBrown, 0, 12, 0, { wood: true })); g.add(box(62, 2.5, 2, PAL.tanBrown, 0, 6, 0, { wood: true })); return g; },
  flowers: () => { const g = grouped(box(44, 4, 26, PAL.mudBrown, 0, 2, 0)); for (let i = 0; i < 12; i++) addAt(g, mesh(new THREE.IcosahedronGeometry(3.6, 0), FLOWERS[i % 5], { seed: i }), -17 + (i % 6) * 7, 6, -7 + Math.floor(i / 6) * 14); return g; },
  garden: () => { const g = new THREE.Group(); for (let r = 0; r < 3; r++) { g.add(box(56, 5, 12, PAL.reddyBrown, 0, 2.5, -20 + r * 20, { wood: true })); for (let i = 0; i < 6; i++) addAt(g, mesh(new THREE.IcosahedronGeometry(4, 0), r === 1 ? PAL.lightMossGreen : PAL.flatGreen, { seed: r * 9 + i }), -22 + i * 9, 8, -20 + r * 20); } return g; },
  watertower: () => { const g = new THREE.Group(); [[-14, -14], [14, -14], [-14, 14], [14, 14]].forEach(([x, z]) => g.add(box(4, 70, 4, PAL.milkChocolate, x, 35, z, { wood: true }))); addAt(g, mesh(new THREE.CylinderGeometry(24, 24, 34, 12), PAL.tanBrown, { wood: true }), 0, 87, 0); addAt(g, mesh(new THREE.ConeGeometry(27, 14, 12), PAL.bluegreen), 0, 111, 0); return g; },
  market: () => { const g = new THREE.Group(); [[-26, -14], [26, -14], [-26, 14], [26, 14]].forEach(([x, z]) => g.add(box(3, 30, 3, PAL.milkChocolate, x, 15, z, { wood: true }))); for (let i = 0; i < 6; i++) g.add(box(9.5, 2, 34, i % 2 ? PAL.offWhite : PAL.terra, -24 + i * 9.6, 31, 0)); g.add(box(50, 12, 10, PAL.tanBrown, 0, 6, 10, { wood: true }));
    for (let i = 0; i < 5; i++) addAt(g, mesh(new THREE.IcosahedronGeometry(3.4, 0), [PAL.gold, PAL.terra, PAL.lightMossGreen, PAL.pumpkin, PAL.rose][i], { seed: i }), -18 + i * 9, 14, 10); return g; },
  workshop: () => smithy(),
  greenhouse: () => { const g = grouped(box(70, 4, 44, PAL.milkChocolate, 0, 2, 0, { wood: true }), box(66, 30, 40, PAL.glass, 0, 19, 0, { glass: true, clear: true })); for (let x = -33; x <= 33; x += 11) g.add(box(2, 34, 42, PAL.offWhite, x, 19, 0)); for (let i = 0; i < 8; i++) addAt(g, mesh(new THREE.IcosahedronGeometry(5, 0), PAL.flatGreen, { seed: i }), -26 + i * 7.5, 9, 0); return g; },
};
export const PROPS: Record<string, [string, number, string, number]> = { // kind: [name, cost, tab, radius]
  oak: ["Oak", 3, "deco", 40], birch: ["Birch", 3, "deco", 34], maple: ["Maple", 3, "deco", 40], bush: ["Bush", 1, "deco", 18], flowers: ["Flower bed", 3, "deco", 26], planter: ["Planter", 2, "deco", 18],
  bench: ["Bench", 2, "deco", 18], lamp: ["Street lamp", 4, "deco", 12], fence: ["Fence", 2, "deco", 32], garden: ["Vegetable beds", 6, "deco", 40],
  market: ["Market stall", 25, "service", 40], workshop: ["Smithy workshop", 30, "service", 104], greenhouse: ["Greenhouse", 40, "service", 48], watertower: ["Water tower", 60, "service", 36],
};
