/* gazebo (organism)
   For: the meeting place, which grows with the meetings you've held.
   Remember: rebuildGazebo redraws it. */
import * as THREE from "three";
import { DATA } from "../world/day";
import { height } from "../world/hills";
import { pickables, place } from "../world/places";
import { hash } from "../world/random";
import { renderer } from "../world/renderer";
import { clear } from "../world/streets";
import type { Model } from "../world/types";
import { LOOK, looks } from "../atoms/looks";
import { SWAP } from "../atoms/materials";
import { mesh } from "../atoms/mesh";
import { BLOOM } from "../atoms/paints";
import { PAL } from "../atoms/palette";
import { flowers } from "../molecules/flowers";

// the meeting place: a timber gazebo on the work bank by the lower bridge, standing on the grass with no base.
// It grows with the meetings you hold: a log pergola under a vine, then a shingled gazebo, then a large garden pavilion.
const GAZEBO_AT = [0, 10, 40]; // meetings held for tier 1, 2 and 3
const gazeboState: { preview?: number; [more: string]: any } = { preview: undefined };
const gazeboTier = () => gazeboState.preview ?? (DATA.meetingsHeld >= GAZEBO_AT[2] ? 3 : DATA.meetingsHeld >= GAZEBO_AT[1] ? 2 : 1);
export let rebuildGazebo: () => void = () => {};
export function buildGazebo() {
  const g = new THREE.Group(), cx = 620, cz = 800;
  const LOG = [PAL.rawSienna, PAL.muddyBrown, PAL.leather, PAL.rawUmber], SHINGLE = [PAL.mediumGrey, PAL.oliveBrown, PAL.purpleGrey], MOSS = PAL.khakiGreen, BARK = PAL.darkOliveGreen;
  function build() {
    const old: any[] = []; g.traverse((o) => { if (o.isMesh) old.push(o); });
    for (let i = pickables.length - 1; i >= 0; i--) if (old.includes(pickables[i])) pickables.splice(i, 1);
    while (g.children.length) g.remove(g.children[0]);
    const tier = gazeboTier(), gz = new THREE.Group(); gz.position.set(cx, height(cx, cz), cz); g.add(gz);
    const add = (m: Model, x: number, y: number, z: number, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; gz.add(m); return m; };
    let sd = 1700; const sid = () => sd++;
    const log = (r: number, h: number, x: number, z: number, k = 0) => { const m = add(mesh(new THREE.CylinderGeometry(r * 0.9, r * 1.08, h, 7), LOG[k % 4], { wood: true, seed: sid(), jitter: 0.22 }), x, h / 2 - 1, z, hash(k, 3) * 3); m.rotation.z = (hash(k, 4) - 0.5) * 0.04; return m; };
    const beam = (x1: number, z1: number, x2: number, z2: number, y: number, r = 2.4, k = 0) => { const len = Math.hypot(x2 - x1, z2 - z1), m = add(mesh(new THREE.CylinderGeometry(r, r * 1.05, len + 6, 6), LOG[(k + 1) % 4], { wood: true, seed: sid(), jitter: 0.2 }), (x1 + x2) / 2, y, (z1 + z2) / 2); m.rotation.set(0, -Math.atan2(z2 - z1, x2 - x1), Math.PI / 2); return m; };
    // climbing plants: a column of leafy clumps up a post, with a few flowers in them
    const vine = (x: number, z: number, h: number, k: number) => { for (let y = 4, i = 0; y < h; y += 7 + hash(k, i) * 4, i++) { const a = hash(k, i + 9) * 6.28, r = 2.5 + hash(k, i + 2) * 2;
        add(mesh(new THREE.IcosahedronGeometry(3.6 + hash(k, i + 5) * 2.4, 0), hash(k, i + 7) > 0.5 ? PAL.leaf : MOSS, { seed: sid(), jitter: 0.3 }), x + Math.cos(a) * r, y, z + Math.sin(a) * r);
        if (hash(k, i + 11) > 0.55) add(mesh(new THREE.IcosahedronGeometry(1.6, 0), BLOOM[(k + i) % BLOOM.length], { jitter: 0 }), x + Math.cos(a) * (r + 3), y + 1.5, z + Math.sin(a) * (r + 3)); } };
    const logBench = (x: number, z: number, ry: number, len: number, k: number) => { const b = new THREE.Group(); b.position.set(x, 0, z); b.rotation.y = ry; gz.add(b);
      const seat = mesh(new THREE.CylinderGeometry(4.2, 4.4, len, 7), LOG[k % 4], { wood: true, seed: sid(), jitter: 0.2 }); seat.rotation.z = Math.PI / 2; seat.position.y = 8; b.add(seat);
      [-1, 1].forEach((s2) => { const st = mesh(new THREE.CylinderGeometry(3.4, 3.8, 6, 7), BARK, { seed: sid(), jitter: 0.2 }); st.position.set(s2 * len * 0.32, 3, 0); b.add(st); }); };
    // wildflowers in loose drifts, not beds; a few boulders; a path of irregular flat stones
    const meadow = (r0: number, r1: number, n: number, k0: number) => { for (let i = 0; i < n; i++) { const a = hash(k0, i) * 6.28, d = r0 + hash(k0, i + 50) * (r1 - r0), x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.38) continue; // keep the path clear (it comes in from +z)
        add(mesh(new THREE.IcosahedronGeometry(4 + hash(k0, i + 7) * 4, 0), hash(k0, i + 3) > 0.4 ? PAL.leaf : MOSS, { seed: sid(), jitter: 0.35 }), x, 1.5, z).scale.y = 0.6;
        flowers(gz, x, 3, z, 9, k0 * 7 + i); } };
    const rock = (x: number, z: number, s: number, k: number) => { const m = add(mesh(new THREE.DodecahedronGeometry(s, 0), [PAL.grey58, PAL.grey52c, PAL.grey62][k % 3], { seed: sid(), jitter: 0.3 }), x, s * 0.25, z, hash(k, 2) * 6); m.scale.set(1.2, 0.6, 1); };
    const path = (from: number, to: number, k0: number) => { for (let d = from, i = 0; d < to; d += 17 + hash(k0, i) * 5, i++) { // a gently winding line of flat stones
        const m = add(mesh(new THREE.CylinderGeometry(5 + hash(k0, i + 1) * 2, 6 + hash(k0, i + 1) * 2, 1.4, 6), PAL.stone, { seed: sid(), jitter: 0.2 }), Math.sin(d / 40) * 10 + (hash(k0, i + 2) - 0.5) * 4, 0.3, d, hash(k0, i + 3) * 3); m.scale.x = 0.9 + hash(k0, i + 4) * 0.4; } };
    const tree = (x: number, z: number, h: number, k: number) => { add(mesh(new THREE.CylinderGeometry(2.2, 3.4, h, 6), BARK, { seed: sid(), jitter: 0.2 }), x, h / 2, z);
      for (let i = 0; i < 4; i++) add(mesh(new THREE.IcosahedronGeometry(h * 0.32 + hash(k, i) * 6, 1), i % 2 ? PAL.leaf : MOSS, { seed: sid(), jitter: 0.25 }), x + (hash(k, i + 1) - 0.5) * h * 0.4, h + (hash(k, i + 2) - 0.3) * h * 0.3, z + (hash(k, i + 3) - 0.5) * h * 0.4); };

    if (tier === 1) { // a log pergola: four posts, two beams, rafters, a vine grown over the top, a bench and a stump table
      const W = 34, D = 26, H = 44;
      [[-W, -D], [W, -D], [-W, D], [W, D]].forEach(([x, z], k) => { log(3.2, H, x, z, k); if (k % 2 === 0) vine(x, z, H, 40 + k); });
      beam(-W - 6, -D, W + 6, -D, H, 2.6, 1); beam(-W - 6, D, W + 6, D, H, 2.6, 2);
      for (let i = 0; i < 7; i++) beam(-W + (i * 2 * W) / 6, -D - 8, -W + (i * 2 * W) / 6, D + 8, H + 4.5, 1.5, i);
      for (let i = 0; i < 14; i++) add(mesh(new THREE.IcosahedronGeometry(6 + hash(i, 61) * 4, 0), hash(i, 62) > 0.5 ? PAL.leaf : MOSS, { seed: sid(), jitter: 0.35 }), (hash(i, 63) - 0.5) * W * 2, H + 7, (hash(i, 64) - 0.5) * D * 2).scale.y = 0.55;
      logBench(0, -D + 6, 0, 44, 1);
      add(mesh(new THREE.CylinderGeometry(9, 10, 10, 8), BARK, { seed: sid(), jitter: 0.2 }), 0, 5, 4); // stump table
      add(mesh(new THREE.CylinderGeometry(10.5, 10.5, 1.6, 9), PAL.sandyBrown, { wood: true, seed: sid() }), 0, 10.6, 4);
      path(D + 10, D + 70, 1); meadow(48, 80, 12, 3); rock(-58, -20, 9, 1); rock(52, 30, 6, 2);
    } else {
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
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.pick = "plaza"; if (!pickables.includes(o)) pickables.push(o); try { if (looks[LOOK].toon) { const pr = SWAP.find(([a]) => a === o.material); if (pr) o.material = pr[1]; } } catch (e: any) { /* first build runs before the looks exist */ } } });
    renderer.shadowMap.needsUpdate = true;
  }
  build();
  clear(cx, cz, 170);
  place("plaza", g, { kind: "Meeting place", title: "The gazebo", body: (): any[] => [["Built", ["Log pergola", "Timber gazebo", "Garden pavilion"][gazeboTier() - 1] + `, tier ${gazeboTier()} of 3`],
      ["Meetings held", gazeboTier() < 3 ? `${DATA.meetingsHeld}, ${Math.max(0, GAZEBO_AT[gazeboTier()] - DATA.meetingsHeld)} more for tier ${gazeboTier() + 1}` : `${DATA.meetingsHeld}, top tier`],
      ...DATA.meetings.map((m) => [m.at, m.title])],
    note: "People gather here at each meeting's time. It grows with the meetings you hold: a log pergola, then a timber gazebo (10 meetings), then a garden pavilion (40).",
    tiers: { get: gazeboTier, previewing: () => gazeboState.preview !== undefined, set: (v: number) => { if (v) gazeboState.preview = v; else delete gazeboState.preview; build(); } } });
  let tierNow = gazeboTier(); rebuildGazebo = () => { if (gazeboTier() !== tierNow) { tierNow = gazeboTier(); build(); } };
}
