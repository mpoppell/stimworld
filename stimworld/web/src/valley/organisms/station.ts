/* station (organism)
   For: the small timber station at the end of the line.
   Remember: the colony built it. */
import * as THREE from "three";
import { height } from "../world/hills";
import { place } from "../world/places";
import { addAt, box, mesh } from "../atoms/mesh";
import { PAL } from "../atoms/palette";
import { framedWindow } from "../molecules/windows";
import { STATION } from "./ruins/list";

/** A small timber station: its platform, waiting room, canopy, benches and lamps. */
export function stationModel() {
  const g = new THREE.Group(), wall = PAL.tanBrown;
  g.add(box(240, 12, 52, PAL.warmGrey, 0, 6, 0, { jitter: 0.06 })); g.add(box(240, 2, 6, PAL.gold, 0, 12.5, -24)); // stone platform with a painted edge
  const house = new THREE.Group(); house.position.set(30, 12, 58);
  house.add(box(110, 46, 50, wall, 0, 23, 0, { wood: true, jitter: 0.04 }));
  for (let yy = 4; yy < 46; yy += 6) house.add(box(112, 5.4, 1.6, [PAL.tanBrown, PAL.dirtBrown][Math.round(yy / 6) % 2], 0, yy, -25.6, { wood: true })); // boards on the platform side
  const rise = 22, pitch = Math.atan2(rise, 25);
  [-1, 1].forEach((sd) => { const rf = box(130, 4, Math.hypot(25, rise) + 10, wall, 0, 46 + rise / 2 + 2, sd * 12.5, { wood: true }); rf.rotation.x = sd * pitch; house.add(rf); });
  house.add(box(18, 30, 3, PAL.milkChocolate, -20, 15, -26.5, { wood: true }));
  [10, 36].forEach((wx) => framedWindow(house, wx, 26, -26.8, 16, 20)); [-44].forEach((wx) => framedWindow(house, wx, 26, -26.8, 16, 20));
  house.add(box(30, 30, 2, PAL.pureWhite, 0, 30, 0)); house.children.pop(); // (keeps the ids in step)
  g.add(house);
  // a canopy along the platform, on timber posts, roofed in the house's timber
  for (let i = 0; i < 5; i++) g.add(box(5, 40, 5, PAL.milkChocolate, -100 + i * 50, 32, 14, { wood: true }));
  const can = box(220, 4, 44, wall, -10, 54, 6, { wood: true }); can.rotation.x = -0.12; g.add(can);
  g.add(box(46, 14, 3, PAL.chestnut, -60, 40, 14.5, { wood: true })); // name board
  { const clock = mesh(new THREE.CylinderGeometry(7, 7, 3, 16), PAL.offWhite, { jitter: 0 }); clock.rotation.x = Math.PI / 2; clock.position.set(40, 44, 13); g.add(clock); }
  [-80, 0, 80].forEach((bx) => { g.add(box(26, 3, 8, PAL.sepia, bx, 20, 4, { wood: true })); g.add(box(26, 8, 2, PAL.sepia, bx, 24, 8, { wood: true })); }); // benches
  [-120, 110].forEach((lx) => { g.add(box(2.4, 40, 2.4, PAL.darkGreyBlue, lx, 32, -18)); addAt(g, mesh(new THREE.SphereGeometry(3, 6, 4), PAL.gold, { glow: true }), lx, 52, -18); }); // lamps
  return g;
}
export function buildStation() {
  // at the end of the line, built by the colony
  STATION.forEach(({ x, z, ry }) => {
    const g = stationModel();
    g.position.set(x, height(x, z), z); g.rotation.y = ry;
    place("station", g, { kind: "Station", title: "Landfall station", body: () => [["Line", "Valley branch, end of the line"]], note: "Built where the old line ran out. Trains don't run yet." });
  });
}
