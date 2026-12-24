/* clinic (organism)
   For: the clinic, which grows from a tent as you keep up with your doses.
   Remember: rebuildClinic redraws it after a dose. */
import * as THREE from "three";
import { DATA } from "../world/day";
import { height } from "../world/hills";
import { SERVED } from "../world/live";
import { pickables, place } from "../world/places";
import { renderer } from "../world/renderer";
import { at, clear } from "../world/streets";
import { LOOK, looks } from "../atoms/looks";
import { SWAP } from "../atoms/materials";
import { box, mesh } from "../atoms/mesh";
import { PAL } from "../atoms/palette";
import { flowers } from "../molecules/flowers";
import { greenRoof } from "../molecules/roofs";
import { framedWindow } from "../molecules/windows";

const CLINIC_AT = [0, 7, 30];
const clinicState: { preview?: number; [more: string]: any } = { preview: undefined };
export let rebuildClinic: () => void = () => {};
const clinicTier = () => clinicState.preview ?? (DATA.wellDays >= CLINIC_AT[2] ? 3 : DATA.wellDays >= CLINIC_AT[1] ? 2 : 1);
const cx = -640, cz = 700; // home side, by the settlement
/** The clinic at one of its three sizes, with your supplies stacked beside it. */
export function drawClinic(g: THREE.Group, tier: number) {
  const y0 = height(cx, cz);
  const cross = (x: number, y: number, z: number, sz = 1) => { [[8, 28], [28, 8]].forEach(([w, h]) => { const m = box(w * sz, h * sz, 3, PAL.softGreen, x, y, z, { glow: true }); g.add(m); }); };
  if (tier === 1) { // the field tent
    const tent = mesh(new THREE.ConeGeometry(82, 96, 6), PAL.white, { seed: 70 }); at(tent, cx, cz, 48); g.add(tent);
    const ward = mesh(new THREE.SphereGeometry(48, 8, 5), PAL.cyan, { seed: 71 }); at(ward, cx + 110, cz + 20, 20).scale.y = 0.8; g.add(ward);
    cross(cx + 12, y0 + 46, cz + 46);
  } else { // a timber-framed clinic, white walls and a matching green roof; at tier 3 a second storey, a ward wing and an atrium
    const H = tier === 2 ? 50 : 96, W = tier === 2 ? 130 : 170, D = tier === 2 ? 80 : 96;
    const b = new THREE.Group(); b.position.set(cx, y0, cz);
    b.add(box(W, H, D, PAL.white, 0, H / 2, 0, { seed: 74, jitter: 0.03 }));
    const floors = Math.round(H / 48); // one row of windows per storey, never above the roof
    for (let f = 0; f < floors; f++) { b.add(box(W + 4, 4, D + 4, PAL.dullOrange, 0, f * 48 + 2, 0)); // timber bands
      for (let i = 0; i < 5; i++) { if (f === 0 && i === 2) continue; // the doors go here
        framedWindow(b, -W / 2 + 18 + i * (W - 36) / 4, f * 48 + 26, D / 2 + 0.5, 16, 22); } } // framed, with a sill, like the reclaimed homes
    b.add(box(30, 36, 3, PAL.milkChocolate, 0, 18, D / 2 + 1.5, { wood: true })); // the doors, timber
    greenRoof(b, W, D, H, PAL.white, 77);
    if (tier === 3) {
      const wing = new THREE.Group(); wing.position.set(W / 2 + 60, 0, 20); wing.add(box(110, 50, 70, PAL.white, 0, 25, 0, { seed: 75, jitter: 0.03 })); wing.add(box(114, 4, 74, PAL.dullOrange, 0, 2, 0));
      for (let i = 0; i < 4; i++) framedWindow(wing, -40 + i * 26, 28, 35.5, 16, 22); greenRoof(wing, 110, 70, 50, PAL.white, 78); b.add(wing);
      const dome = mesh(new THREE.SphereGeometry(34, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), PAL.glass, { seed: 76, jitter: 0.03, clear: true }); dome.position.set(-W / 2 - 10, 0, D / 2 + 20); b.add(dome);
      for (let i = 0; i < 6; i++) { const rib = mesh(new THREE.TorusGeometry(34.5, 1.6, 4, 20, Math.PI), PAL.sepia, { jitter: 0 }); rib.rotation.y = (i / 6) * Math.PI; rib.position.copy(dome.position); b.add(rib); }
    } else { const tent = mesh(new THREE.ConeGeometry(46, 56, 6), PAL.white, { seed: 70 }); tent.position.set(W / 2 + 56, 28, 24); b.add(tent); } // the old tent, kept for triage
    g.add(b); cross(cx, y0 + H - 18, cz + D / 2 + 3, tier === 3 ? 1.3 : 1);
  }
  DATA.supplies.forEach((s, k) => { const c = mesh(new THREE.BoxGeometry(24, s.low ? 8 : 22, 24), s.low ? PAL.cocoa : PAL.ochre, { seed: 72 + k }); at(c, cx - 120 + (k % 2) * 30, cz - 40 + Math.floor(k / 2) * 30 + (tier > 1 ? 120 : 0), s.low ? 4 : 11); g.add(c); });
  for (let k = 0; k < 6; k++) { const h = mesh(new THREE.IcosahedronGeometry(10, 1), k % 2 ? PAL.plum : PAL.leaf, { seed: 80 + k }); at(h, cx - 50 + k * 28, cz + 90 + (tier > 1 ? 20 : 0), 6); g.add(h); flowers(g, h.position.x, h.position.y + 6, h.position.z, 8, 90 + k); }
}
export function buildClinic() {
  const g = new THREE.Group();
  function build() {
    while (g.children.length) g.remove(g.children[0]);
    drawClinic(g, clinicTier());
    g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.userData.pick = "clinic"; if (!pickables.includes(o)) pickables.push(o); try { if (looks[LOOK].toon) { const pr = SWAP.find(([a]) => a === o.material); if (pr) o.material = pr[1]; } } catch (e: any) { /* first build runs before the looks exist; setLook converts it then */ } } });
    renderer.shadowMap.needsUpdate = true;
  }
  build();
  clear(cx, cz, 190);
  clear(cx, cz + 240, 150); clear(cx - 30, cz + 420, 150); // keep the view to the clinic open from the town's usual viewpoint
  place("clinic", g, { kind: "Clinic", title: "Wellbeing", body: (): any[] => [["Building", ["Field tent", "Timber clinic", "Small hospital"][clinicTier() - 1] + `, tier ${clinicTier()} of 3`],
      ["Days with every dose", clinicTier() < 3 ? `${DATA.wellDays}, ${Math.max(0, CLINIC_AT[clinicTier()] - DATA.wellDays)} more for tier ${clinicTier() + 1}` : `${DATA.wellDays}, top tier`],
      ...DATA.doses.map((x) => [`${x.name}${x.amount ? " " + x.amount : ""}, ${x.at}`, x.taken ? "Taken" : x.status === "skipped" ? "Skipped" : x.due ? "Due now" : "Later today"]),
      ...DATA.supplies.filter((x) => x.low).map((x) => [x.name, `${x.left} of supply left`]),
      ...(DATA.water ? [["Water today", `${DATA.water.today} of ${DATA.water.goal || 8} ${DATA.water.unit}`]] : []),
      ...(DATA.alerts || []).map((a) => [a.name, a.text]), ...(DATA.doctor ? [["See the doctor by", DATA.doctor]] : [])],
    note: "It grows with the days you take every dose: a field tent, then a timber clinic (7 days), then a small hospital (30). A missed day doesn't count, and takes nothing away.",
    doses: true, link: SERVED && DATA.wellPanel ? { href: DATA.wellPanel, label: "Open Wellbeing", top: true } : null,
    tiers: { get: clinicTier, previewing: () => clinicState.preview !== undefined, set: (v: number) => { if (v) clinicState.preview = v; else delete clinicState.preview; build(); } } });
  let tierNow = clinicTier(); rebuildClinic = () => { if (clinicTier() !== tierNow) { tierNow = clinicTier(); build(); renderer.shadowMap.needsUpdate = true; } };
}
