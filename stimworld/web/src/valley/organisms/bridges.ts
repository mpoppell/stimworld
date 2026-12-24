/* bridges (organism)
   For: the kinds of bridge, and the two that cross the river.
   Remember: a bridge can be cleared and rebuilt as another kind. */
import * as THREE from "three";
import { riverW, riverX } from "../world/hills";
import { place } from "../world/places";
import { box, mesh } from "../atoms/mesh";
import { DARKW, deckOf } from "../atoms/paints";
import { PAL } from "../atoms/palette";

export const BRIDGE_KINDS: Record<string, [string, (w: number, BW: number) => THREE.Group]> = {
  timber: ["Timber footbridge", (w, BW) => { const g = new THREE.Group(); deckOf(g, w, BW, 4); [-1, 1].forEach((sd) => g.add(box(w, 10, 6, PAL.chestnut, 0, -4, sd * (BW / 2 - 6), { wood: true }))); // stringers below
    [-BW / 2, BW / 2].forEach((dz) => { g.add(box(w, 4, 3, PAL.chestnut, 0, 22, dz, { wood: true })); g.add(box(w, 3, 2.4, PAL.chestnut, 0, 14, dz, { wood: true })); for (let i = 0; i <= 8; i++) g.add(box(5, 20, 5, PAL.chestnut, -w / 2 + (i * w) / 8, 14, dz, { wood: true })); }); return g; }],
  arch: ["Timber arch bridge", (w, BW) => { const g = new THREE.Group(); deckOf(g, w, BW, 30);
    [-1, 1].forEach((sd) => { const a = mesh(new THREE.TorusGeometry(w / 2, 6, 6, 24, Math.PI), PAL.chestnut, { wood: true }); a.scale.y = 30 / (w / 2) * 1.6; a.position.set(0, -20, sd * (BW / 2 - 8)); g.add(a);
      for (let i = 1; i < 8; i++) { const x = -w / 2 + (i * w) / 8; g.add(box(4, 30, 4, PAL.milkChocolate, x, 14, sd * (BW / 2 - 8), { wood: true })); } }); // a laminated arch under each edge, posts up to the deck
    [-BW / 2, BW / 2].forEach((dz) => { g.add(box(w, 4, 3, PAL.chestnut, 0, 48, dz, { wood: true })); for (let i = 0; i <= 8; i++) g.add(box(4, 16, 4, PAL.chestnut, -w / 2 + (i * w) / 8, 40, dz, { wood: true })); }); return g; }],
  covered: ["Covered bridge", (w, BW) => { const g = new THREE.Group(), wall = PAL.chestnut; deckOf(g, w, BW, 4);
    [-BW / 2, BW / 2].forEach((dz) => { for (let y = 10; y < 46; y += 6) g.add(box(w, 5.4, 3, DARKW[Math.round(y / 6) % 2], 0, y, dz, { wood: true })); for (let i = 0; i < Math.floor(w / 40); i++) g.add(box(18, 12, 4, PAL.pureWhite, -w / 2 + 30 + i * 40, 30, dz, { glass: true, clear: true })); });
    [-1, 1].forEach((sd) => { const r = box(w + 10, 5, BW * 0.62, wall, 0, 56, sd * BW * 0.24, { wood: true }); r.rotation.x = sd * 0.6; g.add(r); }); return g; }],
};
export const BRIDGES_AT: { key: string; x: number; z: number; w: number }[] = [];
export function buildBridges() {
  // bridges: where home and work meet
  [-160, 430].forEach((z, k) => {
    const g = new THREE.Group(), w = riverW(z) * 2 + 60, x = riverX(z), broken = k === 0, BW = 84; // about 6 m wide
    if (broken) { [-1, 1].forEach((side) => { const half = mesh(new THREE.BoxGeometry(w * 0.32, 6, BW), PAL.chestnut, { seed: 90 + side, wood: true }); half.position.set(x + side * w * 0.34, 4, z); half.rotation.z = side * 0.06; g.add(half); });
      place("bridge:" + k, g, { kind: "Bridge", title: "The broken bridge", body: () => [["Span", `${Math.round(w / 14)} m`]], note: "Snapped in the middle long ago. Clear it and build a new crossing." }); BRIDGES_AT.push({ key: "bridge:" + k, x, z, w }); return; }
    { const b = BRIDGE_KINDS.timber[1](w, BW); b.position.set(x, 0, z); b.updateMatrixWorld(true); b.children.forEach((ch) => { const m2 = ch.clone(); m2.applyMatrix4(b.matrix); g.add(m2); }); } // the first bridge: dark timber
    place("bridge:" + k, g, { kind: "Bridge", title: "The timber bridge", body: () => [["Span", `${Math.round(w / 14)} m`]], note: "The first thing the colony built: home on one bank, work on the other." }); BRIDGES_AT.push({ key: "bridge:" + k, x, z, w });
  });
}
