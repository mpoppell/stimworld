/* dee (organism)
   For: Dee the rover, your vacuum.
   Remember: Dee moves only when the real one is cleaning. */
import * as THREE from "three";
import { DATA } from "../world/day";
import { pickables, places } from "../world/places";
import { scene } from "../world/renderer";
import { mesh } from "../atoms/mesh";
import { PAL } from "../atoms/palette";

// Dee, the robot vacuum, sweeps the home bank
export const dee = mesh(new THREE.CylinderGeometry(18, 17, 9, 10), PAL.white, { seed: 540 });
export function buildDee() {
  scene.add(dee);
  places.dee = { group: dee, kind: "Rover", title: "Dee", body: () => [["Now", DATA.dee === "cleaning" ? "Cleaning" : "Docked"]], note: "Sweeps the home bank while the robot vacuum is cleaning and waits in its dock otherwise." };  pickables.push(dee);
}
dee.userData.pick = "dee";
