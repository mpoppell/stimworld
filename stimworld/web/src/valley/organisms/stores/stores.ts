/* stores (organism)
   For: your supplies, piled up beside the hauler.
   Remember: update() shows the right number of crates. The heap itself is in heap. */
import * as THREE from "three";
import { SUPPLY } from "../../world/day";
import { riverDist } from "../../world/hills";
import { LIVE } from "../../world/live";
import { place, places } from "../../world/places";
import { renderer, scene } from "../../world/renderer";
import { KEEP_CLEAR, roadDist } from "../../world/streets";
import type { Spot } from "../../world/types";
import { EDIT } from "../../world/view";
import { HQ } from "../sites";
import { buildHeap } from "./heap";

export var STORES_READY = false;
export let STORES!: { update: (n: number) => void; centre: () => any; MAX: number; TOP: number; };
export function buildStores() {
  /* the stores: your supplies, piled beside the hauler
     One crate for every 5 supplies, stacked on pallets in rows; spending in Build takes crates away. */
  STORES = (() => {
    const c = Math.cos(HQ.ry), sn = Math.sin(HQ.ry), at = (lx: number, lz: number) => [HQ.x + lx * c + lz * sn, HQ.z - lx * sn + lz * c];
    /* clear of the hull and its solar wing (starboard), the river and the roads: the first spot that fits */
    const SPOT = [[120, -620], [300, -600], [-120, -640], [420, -480], [40, -760]].find(([lx, lz]) => { const [x, z] = at(lx, lz);
      return riverDist(x, z) > 240 && roadDist(x, z) > 180 && !KEEP_CLEAR.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr + 120); }) || [120, -620];
    const { root, chunks, COST, MAX, TOP, CHUNK } = buildHeap(...(at(...(SPOT as Spot)) as Spot), -HQ.ry);
    scene.add(root);

    let real = 0, preview: any = null, shown = -1;
    function show() {
      const n = preview ?? real, k = chunks.filter((ch) => n >= COST(ch.from)).length;
      if (k === shown) return; shown = k; chunks.forEach((ch, i) => (ch.g.visible = i < k)); renderer.shadowMap.needsUpdate = true;
    }
    const update = (n: number) => { real = n || 0; show(); };
    const centre = () => new THREE.Vector3(root.position.x, root.position.y + 40, root.position.z);
    place("stores", root, { kind: "Stores", title: "Supplies", body: () => [["To build with", SUPPLY.n ?? 0], ["Earned today", LIVE && LIVE.today_points ? LIVE.today_points.total : "—"],
        ["On the heap", `${Math.min(MAX, shown * CHUNK)} of ${MAX} pieces`]],
      note: "What your work brings in: boxes, timber, pipe, sacks and barrels heaped beside the hauler. Finishing a task adds to it (low 1, normal 3, high 5, critical 8 supplies); building in Build takes from it. It's full at " + TOP + " supplies.",
      open: { label: "Build with them", fn: () => EDIT.build() } });
    /* the editor's slider: see the heap at any number of supplies, without changing yours */
    places.stores.preview = { label: "Preview the heap", min: 0, max: TOP, step: 10, hint: "Slide to see the heap at that many supplies. Yours come back when you pick something else.",
      get: () => preview ?? real, set: (n) => { preview = n; show(); }, reset: () => { preview = null; show(); } };
    return { update, centre, MAX, TOP };
  })();
  STORES_READY = true;
}
