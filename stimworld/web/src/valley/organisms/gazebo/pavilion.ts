/* pavilion (organism)
   For: the bigger meeting places: a timber gazebo, then a large garden pavilion with a pond.
   Remember: it opens towards the path, and the pavilion at the back too. */
import * as THREE from "three";
import { hash } from "../../world/random";
import { mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { BARK, LOG, MOSS, SHINGLE, type Kit } from "./kit";

export function buildPavilion({ add, sid, log, beam, vine, logBench, meadow, rock, path, tree }: Kit, tier: number) {
  const N = tier === 2 ? 6 : 8, R = tier === 2 ? 50 : 74, H = tier === 2 ? 48 : 60, ang = (k: number) => (k / N) * Math.PI * 2 + Math.PI / 2 + Math.PI / N;
  const door = (k: number) => k === N - 1 || (tier === 3 && k === N / 2 - 1); // open sides: towards the path (+z), and in tier 3 the back too
  for (let k = 0; k < N; k++) { const a = ang(k), x = Math.cos(a) * R, z = Math.sin(a) * R, a2 = ang(k + 1), x2 = Math.cos(a2) * R, z2 = Math.sin(a2) * R;
    log(3.6, H, x, z, k); rock(x * 1.02, z * 1.02, 5, k); // each post on a footing stone
    beam(x, z, x2, z2, H - 3, 2.8, k);
    if (k % 2 === 0) vine(x, z, H - 4, 70 + k);
    if (!door(k)) { // a rail of rough poles, and a log bench inside
      beam(x, z, x2, z2, 15, 1.3, k + 3); beam(x, z, x2, z2, 7, 1.1, k + 5);
      const mx = (x + x2) / 2, mz = (z + z2) / 2; logBench(mx * 0.8, mz * 0.8, -Math.atan2(z2 - z, x2 - x), Math.hypot(x2 - x, z2 - z) * 0.6, k); } }
  // the roof: cedar shingles in steps, mossy at the eaves, rafters showing underneath
  const roofR = R + 12, layers = tier === 2 ? 3 : 4;
  for (let L = 0; L < layers; L++) { const r1 = roofR * (1 - L / layers), r0 = roofR * (1 - (L + 1) / layers) + 2, h = (tier === 2 ? 28 : 34) / layers;
    add(mesh(new THREE.CylinderGeometry(Math.max(r0, 3), r1, h + 1.5, N), SHINGLE[L % 3], { wood: true, seed: sid(), jitter: 0.12 }), 0, H + 1 + L * h + h / 2, 0, Math.PI / N + (Math.PI / 2)); }
  add(mesh(new THREE.CylinderGeometry(roofR + 0.5, roofR + 1.2, 2.2, N), MOSS, { seed: sid(), jitter: 0.25 }), 0, H + 0.6, 0, Math.PI / N + Math.PI / 2);
  for (let k = 0; k < N; k++) { const a = ang(k), x = Math.cos(a) * R * 0.5, z = Math.sin(a) * R * 0.5; const m = beam(0, 0, Math.cos(a) * R, Math.sin(a) * R, H + 6, 1.4, k + 9); m.rotation.x = 0; m.position.set(x, H + 8, z); m.rotation.y = -a; m.rotation.z = Math.PI / 2 - 0.32; }
  const top = H + (tier === 2 ? 28 : 34);
  if (tier === 3) { // a little lantern on the ridge, a hanging lamp, and a round table
    add(mesh(new THREE.CylinderGeometry(10, 11, 10, N), LOG[2], { wood: true, seed: sid() }), 0, top + 4, 0, Math.PI / N);
    add(mesh(new THREE.ConeGeometry(15, 12, N), SHINGLE[0], { wood: true, seed: sid() }), 0, top + 15, 0, Math.PI / N);
    add(mesh(new THREE.SphereGeometry(4.2, 10, 8), PAL.palePeach, { glow: true }), 0, H - 10, 0);
    add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 12, 4), PAL.eggplant), 0, H - 3, 0);
    add(mesh(new THREE.CylinderGeometry(15, 14, 2, 10), PAL.sandyBrown, { wood: true, seed: sid() }), 0, 12.5, 0);
    add(mesh(new THREE.CylinderGeometry(7, 9, 11, 8), BARK, { seed: sid(), jitter: 0.2 }), 0, 6, 0);
  } else add(mesh(new THREE.ConeGeometry(4, 8, 6), SHINGLE[1], { seed: sid() }), 0, top + 3, 0);
  path(R + 10, R + 90, 2); meadow(R + 20, R + (tier === 3 ? 80 : 55), tier === 3 ? 30 : 18, 5);
  rock(-R - 34, -20, 10, 3); rock(R + 30, -34, 7, 4);
  if (tier === 3) { // the full garden: a still pond edged with stones, reeds, and two trees giving shade
    const px = R + 70, pz = 20, pond = add(mesh(new THREE.CylinderGeometry(30, 30, 1.2, 14), PAL.steelGrey, { seed: sid(), jitter: 0.05 }), px, 0.2, pz); pond.scale.z = 0.7;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.28; rock(px + Math.cos(a) * 31, pz + Math.sin(a) * 22, 3.5 + hash(i, 81) * 3, i); }
    for (let i = 0; i < 6; i++) add(mesh(new THREE.ConeGeometry(1.4, 14 + hash(i, 82) * 6, 4), MOSS, { seed: sid() }), px - 18 + hash(i, 83) * 10, 8, pz - 10 + i * 3);
    tree(-R - 60, R * 0.4, 46, 1); tree(-R * 0.6, -R - 50, 54, 2); rock(-R - 10, -R + 4, 12, 5); rock(R + 6, R - 10, 6, 6); }
}
