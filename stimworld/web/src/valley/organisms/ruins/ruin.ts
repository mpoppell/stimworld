/* ruin (organism)
   For: one abandoned building, and how it looks once it's reclaimed.
   Remember: both are built at once, and only one is shown. The parts are in shell, abandoned and reclaimed. */
import * as THREE from "three";
import { isReclaimed } from "../../world/day";
import { place, places } from "../../world/places";
import { at, CLAIMS, clear } from "../../world/streets";
import type { RuinSpot, Spot3 } from "../../world/types";
import { flatten } from "../../atoms/merge";
import { buildAbandoned } from "./abandoned";
import { farmstead } from "./farmstead";
import { ruins } from "./list";
import { buildReclaimed } from "./reclaimed";
import { buildShell } from "./shell";

export function ruin(R: RuinSpot, k: number) {
  if (R.farm) return farmstead(R, k);
  const root = new THREE.Group(), wild = new THREE.Group(), kept = new THREE.Group();
  buildShell(root, R, k); buildAbandoned(wild, R, k); buildReclaimed(kept, R, k);
  flatten(root); flatten(wild); flatten(kept);
  root.add(wild, kept);
  if (R.model) return { root, wild, kept }; // a showcase copy (see the editor): just the model
  root.rotation.y = Math.atan2(R.face[0], R.face[1]); // the front faces the street
  at(root, R.x, R.z, -2);
  R.key = "ruin:" + k;
  const rec: any = { R, root, wild, kept, k: isReclaimed(R) ? 1 : 0, claim: [R.x, R.z, 190] as Spot3 };
  rec.was = rec.k === 1;
  if (rec.was) CLAIMS.push(rec.claim);
  ruins.push(rec);
  clear(R.x, R.z, R.r);
  place("ruin:" + k, root, { kind: "", title: R.label, body: () => [], note: "" });
  places["ruin:" + k].ruin = rec;
  return rec;
}
