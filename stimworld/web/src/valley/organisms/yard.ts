/* yard (organism)
   For: one of every kind of model, set out in rows away from the town.
   Remember: only the editor shows it. */
import * as THREE from "three";
import { height } from "../world/hills";
import { hash } from "../world/random";
import { scene } from "../world/renderer";
import { LIT } from "../atoms/materials";
import { bake, concat } from "../atoms/merge";
import { SHIRTS } from "../atoms/paints";
import { person } from "../molecules/person";
import { bush, deadTree, tree } from "../molecules/tree";
import { BRIDGE_KINDS } from "./bridges";
import { BUILD, SITE_KINDS } from "./homes/kinds";
import { RUIN_TYPES } from "./ruins/kinds";
import { RUINS, YARD } from "./ruins/list";
import { ruin } from "./ruins/ruin";

/* the showcase yard: one of every kind of home and bridge, set out in rows away from the town. Only the
   editor shows it (see "the editor" below). */
export const yard = new THREE.Group();
 yard.visible = false;
export function startYard() {
    scene.add(yard);
}
export const YARD_ITEMS: Record<string, any[]> = { homes: [], bridges: [], trees: [], people: [], ruins: [] };
export function fillYard() {
  SITE_KINDS.forEach((kind, i) => { const b = BUILD[kind][1](1, 900 + i * 7); b.position.set(YARD.x + i * YARD.step, height(YARD.x + i * YARD.step, YARD.z), YARD.z); yard.add(b); YARD_ITEMS.homes.push({ kind, obj: b }); });
  Object.keys(BRIDGE_KINDS).forEach((kind, i) => { const b = BRIDGE_KINDS[kind][1](260, 84); const bx = YARD.x + 300 + i * 420; b.position.set(bx, height(bx, YARD.z + 330), YARD.z + 330); yard.add(b); YARD_ITEMS.bridges.push({ kind, obj: b }); });
  yard.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
}
export function finishYard() {
  // a pair for each building type, abandoned and reclaimed, in a row on the far side of the yard
  RUIN_TYPES.filter((T) => T.id !== "farm").forEach((T, i) => {
    const of = RUINS.filter((R) => R.type === T && !R.collapsed).sort((a, b) => a.w * a.d - b.w * b.d), mid = of[Math.floor(of.length / 2)]; if (!mid) return;
    const pair = [false, true].map((reclaimed, j) => { const m = ruin({ ...mid, model: true }, RUINS.indexOf(mid)); /* the median-sized one with its roof on */ const x = YARD.x - 200 + i * 300, z = YARD.z - 420 - j * 300;
      m.root.position.set(x, height(x, z) - 2, z); m.wild.visible = !reclaimed; m.kept.visible = reclaimed; yard.add(m.root); return m; });
    YARD_ITEMS.ruins.push({ T, wild: pair[0].root, kept: pair[1].root }); });
  { const firstK = (test: (k: number) => boolean) => { for (let k = 0; k < 500; k++) if (test(k)) return k; return 0; };
    const kindOf = (k: number) => Math.floor(hash(k, 7) * 4);
    const row = [["Oak", firstK((k: any) => kindOf(k) === 0)], ["Birch", firstK((k: any) => kindOf(k) === 1)], ["Maple", firstK((k: any) => kindOf(k) === 2 && hash(k, 8) <= 0.72)], ["Maple, turning", firstK((k: any) => kindOf(k) === 2 && hash(k, 8) > 0.72)], ["Elm", firstK((k: any) => kindOf(k) === 3)]];
    const z = YARD.z + 640;
    row.forEach(([name, k]: any[], i) => { const x = YARD.x + 380 + i * 140; YARD_ITEMS.trees.push({ name, obj: bakedModel(() => tree(x, z, 1.1, k)) }); });
    { const x = YARD.x + 380 + 5 * 140; YARD_ITEMS.trees.push({ name: "Bush", obj: bakedModel(() => bush(x, z, 1.1, 3)) }); }
    { const x = YARD.x + 380 + 6 * 140; YARD_ITEMS.trees.push({ name: "Dead tree", obj: bakedModel(() => deadTree(x, z, 1.1, 5)) }); }
    for (let i = 0; i < 4; i++) { const p = person(SHIRTS[i], 700 + i), x = YARD.x + 420 + i * 40, z2 = YARD.z + 820; p.position.set(x, height(x, z2), z2); p.rotation.y = 0.4; yard.add(p); YARD_ITEMS.people.push(p); }
  }
}
// extra showcase models, in rows behind the homes and bridges: one of each tree, a bush, a dead tree, and colonists
const bakedModel = (fn: () => void) => { const n0 = bake.length; fn(); const m = new THREE.Mesh(concat(bake.splice(n0)), LIT); m.castShadow = m.receiveShadow = true; yard.add(m); return m; };
