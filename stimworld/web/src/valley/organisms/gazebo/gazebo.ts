/* gazebo (organism)
   For: the meeting place, which grows with the meetings you've held.
   Remember: rebuildGazebo redraws it. Its parts are in kit, and its three sizes in pergola and pavilion. */
import * as THREE from "three";
import { DATA } from "../../world/day";
import { height } from "../../world/hills";
import { pickables, place } from "../../world/places";
import { renderer } from "../../world/renderer";
import { clear } from "../../world/streets";
import { LOOK, looks } from "../../atoms/looks";
import { SWAP } from "../../atoms/materials";
import { gazeboKit } from "./kit";
import { buildPavilion } from "./pavilion";
import { buildPergola } from "./pergola";

// the meeting place: a timber gazebo on the work bank by the lower bridge, standing on the grass with no base.
// It grows with the meetings you hold: a log pergola under a vine, then a shingled gazebo, then a large garden pavilion.
const GAZEBO_AT = [0, 10, 40]; // meetings held for tier 1, 2 and 3
const gazeboState: { preview?: number; [more: string]: any } = { preview: undefined };
const gazeboTier = () => gazeboState.preview ?? (DATA.meetingsHeld >= GAZEBO_AT[2] ? 3 : DATA.meetingsHeld >= GAZEBO_AT[1] ? 2 : 1);
export let rebuildGazebo: () => void = () => {};
export function buildGazebo() {
  const g = new THREE.Group(), cx = 620, cz = 800;
  function build() {
    const old: any[] = []; g.traverse((o) => { if (o.isMesh) old.push(o); });
    for (let i = pickables.length - 1; i >= 0; i--) if (old.includes(pickables[i])) pickables.splice(i, 1);
    while (g.children.length) g.remove(g.children[0]);
    const tier = gazeboTier(), gz = new THREE.Group(); gz.position.set(cx, height(cx, cz), cz); g.add(gz);
    const kit = gazeboKit(gz);
    if (tier === 1) buildPergola(kit); else buildPavilion(kit, tier);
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
