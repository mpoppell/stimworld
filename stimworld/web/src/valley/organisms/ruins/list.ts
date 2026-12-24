/* list (organism)
   For: the old town's buildings: where they stand and the ones that are up.
   Remember: RUINS is the plan, and ruins is what's been built. */
import * as THREE from "three";
import type { BuiltRuin, RuinSpot, Spot } from "../../world/types";

export const RUINS: RuinSpot[] = [];
// The town thins out into farms: a farmhouse, a barn and a silo, with fields gone to seed. Reclaimed last, being furthest out.
export const FARMS = [
  { house: [-1960, -320], name: "Old Hollis farm", fields: [[-2360, -520, 460, 280, 0.1], [-2360, -150, 460, 280, 0.1]] },
  { house: [-1920, 1030], name: "Creekside farm", fields: [[-2390, 980, 440, 270, -0.15]] },
  { house: [2000, 300], name: "Orchard farm", fields: [[2400, 250, 460, 280, -0.1], [2400, 640, 440, 270, -0.1]] },
  { house: [1980, -960], name: "Top paddock", fields: [[2380, -1090, 460, 280, 0.2]] },
];
const RAIL: Spot[] = [[-640, 4650], [-700, 3800], [-820, 3000], [-1000, 2300], [-1200, 1700], [-1360, 1250], [-1440, 980]];
export const RAIL_PTS: Spot[] = (() => { const out: Spot[] = []; for (let i = 1; i < RAIL.length; i++) { const [ax, az] = RAIL[i - 1], [bx, bz] = RAIL[i], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 24); for (let j = i === 1 ? 0 : 1; j <= n; j++) out.push([ax + ((bx - ax) * j) / n, az + ((bz - az) * j) / n]); } return out; })();
// the review yard: a cleared field in the foreground of the work bank where every building type stands side by side
export const YARD = { x: 560, z: 2150, step: 210 };
export const ruins: BuiltRuin[] = [];

export const WALLS: { g: THREE.Group; x: number; z: number; ry: number }[] = [], STATION: { x: number; z: number; ry: number; nx: number; nz: number }[] = [];
