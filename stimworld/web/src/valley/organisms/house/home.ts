/* home (organism)
   For: your house in the valley, near the spring.
   Remember: it's turned so that north on the plan is north in the valley. */
import * as THREE from "three";
import { riverDist, riverX, SPRING } from "../../world/hills";
import { place } from "../../world/places";
import { HOOKS } from "../../world/renderer";
import { at, CLAIMS, clear, KEEP_CLEAR, roadDist } from "../../world/streets";
import { HOUSE_SCALE, houseGlass, isLamp, NORTH_TURN, tintGlass } from "./glass";
import { buildHouse } from "./model";
import { DEVICES, ROOMS } from "./plan";

export function buildHome() {
  const houseModel = buildHouse(HOUSE_SCALE, false, { glass: houseGlass });
  const houseSpot = (() => { const c = Math.cos(NORTH_TURN), s = Math.sin(NORTH_TURN); let best = null;
    for (let z = 100; z <= 1200; z += 20) for (const D of [460, 520, 600, 680, 760, 860]) { const x = riverX(z) - D, d = Math.hypot(x - SPRING.x, z - SPRING.y);
      if (best && d >= best.d) continue;
      const pts = []; for (let px = -6.2; px <= 6.2; px += 1.55) for (let pz = -5.2; pz <= 5.2; pz += 1.3) pts.push([x + (px * c + pz * s) * HOUSE_SCALE, z + (-px * s + pz * c) * HOUSE_SCALE]);
      if (!pts.every(([qx, qz]) => roadDist(qx, qz) > 70 && riverDist(qx, qz) > 140 && !KEEP_CLEAR.some(([cx, cz, cr]) => Math.hypot(qx - cx, qz - cz) < cr))) continue;
      best = { x, z, d }; }
    return best || { x: -700, z: 900 }; })();
  houseModel.root.position.set(-5.7 * HOUSE_SCALE, 0, -4.6 * HOUSE_SCALE); // centre the lot (house, courtyard and front garden) on the spot
  const houseGroup = new THREE.Group();  houseGroup.add(houseModel.root);  houseGroup.rotation.y = NORTH_TURN;  at(houseGroup, houseSpot.x, houseSpot.z, 0.5);
  houseGroup.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  clear(houseSpot.x, houseSpot.z, 120);  CLAIMS.push([houseSpot.x, houseSpot.z, 220]);
  place("home", houseGroup, { kind: "Your house", title: "Unit 1", body: houseSummary, note: "The floor map opens on its own page, with each room\u2019s lights and devices.", link: { label: "Open the floor map", href: "https://claude.ai/artifact/LAYG4nWvVmbwhYgVZcKuKk" } });
  HOOKS.houseGlass = (night) => tintGlass(houseGlass, night);
  if (HOOKS.night !== null) HOOKS.houseGlass(HOOKS.night!);
}
const houseSummary = (): [string, string | number][] => { const lamps = DEVICES.filter((d) => isLamp(d) && !d.removed), on = lamps.filter((d) => d.on);
  const where = [...new Set(on.map((d) => (d.outside ? "porch" : ROOMS.find((R) => R.id === d.room)?.name.split(" ")[0].toLowerCase())))];
  const ac = DEVICES.filter((d) => d.kind === "ac" && d.on && !d.removed).map((d) => d.name.replace(" Air Con", ""));
  return [["Lights", on.length ? `${on.length} on: ${where.join(", ")}` : "All off"], ["Air con", ac.length ? ac.join(", ") + " running" : "All off"], ["Dee", DEVICES.find((d) => d.kind === "vacuum")!.state === "docked" ? "Docked" : "Cleaning"]]; };
