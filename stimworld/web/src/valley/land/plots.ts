/* plots (land)
   For: choosing a plot for each task: home on the left bank, work on the right.
   Remember: the best plots, close to the bridge, go first. */
import * as THREE from "three";
import { height, riverDist, riverX, SPRING } from "../world/hills";
import { CLAIMS, clear, KEEP_CLEAR, PLOTS, roadDist } from "../world/streets";
import { placeRuins } from "./oldTown";
import { buildRoads } from "./street";
import { wasteland } from "./wasteland";
import { RUINS } from "../organisms/ruins/list";
import { ruin } from "../organisms/ruins/ruin";
import { HQ, PWR } from "../organisms/sites";

  

/** Building plots for tasks: home on the left bank, work on the right. Each lot is about 340 long (along the bank) by
    180 deep, set back beyond the bank road so nothing is ever built on the river or its banks, clear of every street,
    sidewalk and landmark, nearest the bridge first. The house faces the river. */
const PLOT_HALF = [100, 130];
export function placeTown() {
  (function placePlots() {
    const BRIDGE = new THREE.Vector2(riverX(430), 430);
    [["home", -1], ["work", 1]].forEach(([ctx, side]: any[]) => {
      const cand = [];
      for (let z = -900; z <= 1500; z += 20) for (const D of [560, 620, 700, 880, 960, 1060]) {
        const x = riverX(z) + side * D, ry = -side * Math.PI / 2;
        const pts = []; for (let u = -1; u <= 1; u += 0.25) for (let v = -1; v <= 1; v += 0.5) pts.push([x - side * v * PLOT_HALF[1], z + u * PLOT_HALF[0]]); // the lot, long side along the river
        if (pts.some(([px, pz]) => roadDist(px, pz) < 82 || riverDist(px, pz) < 150 || height(px, pz) > 140)) continue; // off every street and sidewalk, well off the river
        if (KEEP_CLEAR.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr + 100)) continue;
        cand.push([x, z, ry, Math.hypot(x - BRIDGE.x, z - BRIDGE.y)]);
      }
      cand.sort((a, b) => a[3] - b[3]);
      for (const c of cand) { if (PLOTS[ctx].length >= 6) break; if (PLOTS[ctx].some(([x, z]) => Math.abs(x - c[0]) < 2 * PLOT_HALF[1] + 20 && Math.abs(z - c[1]) < 2 * PLOT_HALF[0] + 20)) continue; PLOTS[ctx].push(c.slice(0, 3)); }
    });
  })();
  Object.values(PLOTS).flat().forEach(([x, z]) => { clear(x, z, 150); CLAIMS.push([x, z, 220]); });
  CLAIMS.push([SPRING.x, SPRING.y - 60, 330], [-640, 700, 260], [620, 800, 250], [-1450 + PWR.dx, 130 + PWR.dz, 380], [HQ.x, HQ.z, 520]); // spring, clinic, plaza, power, hauler
  buildRoads();
  placeRuins();
  RUINS.forEach(ruin);
  wasteland();
}
