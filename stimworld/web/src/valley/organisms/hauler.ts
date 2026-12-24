/* hauler (organism)
   For: the cargo hauler that brought everyone here, now the headquarters.
   Remember: a lamp on it goes out for each check that's done. */
import * as THREE from "three";
import { DATA } from "../world/day";
import { height } from "../world/hills";
import { place } from "../world/places";
import { vnoise } from "../world/random";
import { at, clear } from "../world/streets";
import { addAt, box, mesh } from "../atoms/mesh";
import { col, PAL } from "../atoms/palette";
import { HQ } from "./sites";

/* the cargo hauler that brought everyone here: now headquarters */
export function hauler() {
  // An old deep-space hauler: a rounded, riveted metal fuselage, a bulbous glazed nose, round engine pods on stub wings.
  const g = new THREE.Group(), METAL = PAL.reclaim2, DARK = PAL.slate, SEAM = PAL.charcoal; // metal M1-M3
  const prof = [[0, -230], [34, -226], [62, -210], [80, -182], [86, -140], [80, -100], [76, -60], [84, -10], [92, 50], [92, 110], [84, 160], [68, 196], [40, 214], [0, 220]].map(([r, y]) => new THREE.Vector2(r, y));
  const hull = mesh(new THREE.LatheGeometry(prof, 40), METAL, { seed: 20, jitter: 0.05, paint: (x, y, z, _nx, ny, _nz, base) => { const a = Math.atan2(z, x), n = vnoise(y * 0.03, a * 2 + 3); return n > 0.74 ? base.clone().lerp(col(PAL.warmBrown), 0.5) : n > 0.58 || (ny < -0.2 && vnoise(y * 0.1, a) > 0.45) ? base.clone().multiplyScalar(0.82) : null; } }); // rust patches and grime, painted
  hull.rotation.z = -Math.PI / 2; hull.scale.set(1, 1, 0.86); g.add(hull); // nose towards −x
  // panel seams and rivet bands round the hull
  [-150, -70, 20, 100, 170].forEach((x, i) => { const r = prof.reduce((best, v) => (Math.abs(v.y - x) < Math.abs(best.y - x) ? v : best)).x; const seam = mesh(new THREE.TorusGeometry(r + 0.5, 2, 5, 28), SEAM, { seed: 21 + i, jitter: 0 }); seam.rotation.y = Math.PI / 2; seam.scale.set(1, 1, 0.86); seam.position.x = x; g.add(seam); });
  // a raised spine along the top, a keel below
  const spine = mesh(new THREE.CylinderGeometry(22, 26, 260, 10), DARK, { seed: 23, jitter: 0.05 }); spine.rotation.z = Math.PI / 2; spine.scale.z = 0.7; spine.position.set(40, 74, 0); g.add(spine);
  const keel = box(240, 16, 30, DARK, 20, -78, 0, { seed: 24 }); g.add(keel);
  // the glazed nose: a big rounded bubble of window, framed in metal
  const glass = mesh(new THREE.SphereGeometry(50, 16, 12), PAL.water2, { seed: 30, jitter: 0.04 }); glass.position.set(-200, 26, 0); glass.scale.set(0.9, 0.78, 0.92); g.add(glass);
  const frame = mesh(new THREE.TorusGeometry(46, 3, 5, 24), SEAM, { jitter: 0 }); frame.rotation.y = Math.PI / 2; frame.position.set(-186, 26, 0); frame.scale.set(1, 0.8, 1); g.add(frame);
  // stub wings with round engine pods, their exhausts glowing faintly
  [-1, 1].forEach((side, k) => {
    const wing = box(80, 10, 70, DARK, 120, -10, side * 100, { seed: 32 + k }); wing.rotation.x = side * 0.15; g.add(wing);
    const pod = mesh(new THREE.SphereGeometry(44, 16, 12), METAL, { seed: 34 + k, jitter: 0.05 }); pod.scale.set(1.5, 0.95, 0.95); pod.position.set(140, -14, side * 152); g.add(pod);
    const ring = mesh(new THREE.TorusGeometry(40, 5, 6, 20), SEAM, { jitter: 0 }); ring.rotation.y = Math.PI / 2; ring.position.set(140, -14, side * 152); g.add(ring);
    const glow = mesh(new THREE.CylinderGeometry(24, 24, 4, 16), PAL.dullOrange, { glow: true }); glow.rotation.z = Math.PI / 2; glow.position.set(204, -14, side * 152); g.add(glow);
  });
  // a rounded tail fin, patched where it was mended
  const fin = mesh(new THREE.CylinderGeometry(60, 60, 8, 16, 1, false, 0, Math.PI), DARK, { seed: 36 }); fin.rotation.x = Math.PI / 2; fin.position.set(170, 70, 0); fin.scale.set(1, 1, 1.2); g.add(fin);
  [[-60, 40, 76, PAL.dullOrange], [60, -30, 78, PAL.sepia], [-20, 30, -76, PAL.dullOrange]].forEach(([x, y, z, c]: any[], k) => g.add(box(46, 30, 4, c, x, y, z, { seed: 37 + k, jitter: 0.1 })));
  // portholes along the side, warm inside
  // portholes: one even row, each set into the curve of the hull and facing straight out from it
  const hullR = (x: number) => { for (let i = 1; i < prof.length; i++) if (x <= prof[i].y) { const a = prof[i - 1], b = prof[i], t = (x - a.y) / (b.y - a.y); return a.x + (b.x - a.x) * t; } return 0; };
  g.userData.onHull = (x: any, ang: any, side: any) => { const r = hullR(x) + 1, n = new THREE.Vector3(0, Math.sin(ang), side * Math.cos(ang) / 0.86).normalize();
    return { pos: new THREE.Vector3(x, r * Math.sin(ang), side * r * 0.86 * Math.cos(ang)), quat: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n) }; };
  for (let i = 0; i < 5; i++) [-1, 1].forEach((side) => { const ph = mesh(new THREE.CylinderGeometry(8, 8, 3, 10), PAL.amber, { glow: true }), at2 = g.userData.onHull(-100 + i * 40, 0.36, side);
    ph.position.copy(at2.pos); ph.quaternion.copy(at2.quat); g.add(ph);
    const rim = mesh(new THREE.TorusGeometry(9, 1.6, 4, 12), SEAM, { jitter: 0 }); rim.position.copy(at2.pos); rim.quaternion.copy(at2.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))); g.add(rim); });
  // the loading ramp, lowered to the ground at the stern; landing legs with round feet
  // a crew door amidships with fold-down steps, sized for a person (about 2.4 m high)
  { const o = g.userData.onHull(40, -0.25, 1); const door = box(26, 36, 4, PAL.slate, 0, 0, 0); door.position.copy(o.pos); door.quaternion.copy(o.quat).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))); g.add(door);
    for (let i = 0; i < 5; i++) g.add(box(24, 2.5, 8, PAL.darkGreyBlue, 40, -46 - i * 13, o.pos.z + 8 + i * 7)); }
  g.add(box(6, 56, 66, PAL.charcoal, 214, -16, 0)); // the open hatch at the stern; the ramp is laid down to the ground when the ship is placed
  [[-120, -60], [-120, 60], [110, -64], [110, 64]].forEach(([x, z]) => { g.add(box(10, 60, 10, SEAM, x, -88, z)); addAt(g, mesh(new THREE.CylinderGeometry(16, 18, 6, 10), SEAM), x, -116, z); });
  // solar sails raised over the spine: the colony's first power
  [-1, 1].forEach((side) => {
    const wing = new THREE.Group(); wing.position.set(20, 112, side * 40); wing.rotation.x = -side * 0.42;
    wing.add(box(220, 3, 110, PAL.deepTeal, 0, 0, side * 58, { seed: 40 + side, jitter: 0.06 }));
    wing.add(box(224, 5, 5, PAL.gold, 0, 1, side * 114));
    for (let i = -2; i <= 2; i++) wing.add(box(2, 4, 110, PAL.gold, i * 55, 1, side * 58));
    g.add(wing);
    g.add(box(6, 40, 6, PAL.reclaim, -60, 94, side * 40)); g.add(box(6, 40, 6, PAL.reclaim, 100, 94, side * 40));
  });
  return g;
}
// HQ: the cargo hauler that brought everyone here, landed on the home side behind the first houses
const shipLights = [];
export function buildHauler() {
  const g = hauler();
  DATA.checks.forEach((c, k) => { const o = g.userData.onHull(-60 + k * 50, 0.78, 1), l = box(16, 3, 10, c.done ? PAL.amber : PAL.charcoal, 0, 0, 0, { glow: c.done }); l.position.copy(o.pos); l.quaternion.copy(o.quat); g.add(l); shipLights.push(l); });
  g.rotation.y = HQ.ry; g.scale.set(1.35, 1.2, 1.2); // about 50 m long: room for a hold, crew decks and a flight deck
  at(g, HQ.x, HQ.z, 112 * 1.2 + 4);
  { // the ramp: hinged at the hatch, its foot resting on the ground behind the ship
    const hx = 214, hy = -42, fx = 330, wx = g.position.x + Math.cos(HQ.ry) * fx * g.scale.x, wz = g.position.z - Math.sin(HQ.ry) * fx * g.scale.x, gy = (height(wx, wz) - g.position.y) / g.scale.y + 2;
    const L = Math.hypot(fx - hx, hy - gy), ang = Math.atan2(hy - gy, fx - hx), ramp = box(L, 5, 60, PAL.slate, (hx + fx) / 2, (hy + gy) / 2, 0, { seed: 31 }); ramp.rotation.z = -ang; g.add(ramp);
    for (let i = 1; i < 6; i++) { const rung = box(3, 3, 56, PAL.charcoal, hx + ((fx - hx) * i) / 6, hy + ((gy - hy) * i) / 6 + 3, 0); rung.rotation.z = -ang; g.add(rung); } }
  for (let t = -1; t <= 1; t += 0.5) clear(HQ.x - Math.cos(HQ.ry) * t * 400, HQ.z + Math.sin(HQ.ry) * t * 400, 280); // the whole landing field, nose to ramp
  place("ship", g, { kind: "Headquarters", title: "The hauler", body: () => DATA.checks.map((c) => [c.name, c.done ? "Done" : "Not yet"]), note: "The cargo ship that brought everyone here. Each daily check switches on a light along its hull." });
}
