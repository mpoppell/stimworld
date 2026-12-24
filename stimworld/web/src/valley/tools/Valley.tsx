/* Valley (tool)
   For: everything in the valley, in the order it's built.
   Remember: the order matters. Later steps look at what earlier ones placed, and share one run of random numbers. */
import { useState } from "react";
import { scene } from "../world/renderer";
import { buildGround } from "../land/ground";
import { buildRiver } from "../land/river";
import { buildBackdrop } from "../land/backdrop";
import { buildSky } from "../land/sky";
import { buildAir } from "../land/air";
import { addLights, lightNow } from "../land/light";
import { clearFarms } from "../land/oldTown";
import { buildSpring } from "../organisms/spring";
import { buildBridges } from "../organisms/bridges";
import { chooseSites } from "../organisms/sites";
import { buildHauler } from "../organisms/hauler";
import { buildStores } from "../organisms/stores/stores";
import { buildPower } from "../organisms/battery";
import { buildClinic } from "../organisms/clinic";
import { buildGazebo } from "../organisms/gazebo/gazebo";
import { loadFurniture } from "../organisms/house/furniture";
import { buildHome } from "../organisms/house/home";
import { placeTown } from "../land/plots";
import { readyStructs } from "../organisms/ruins/rebuild";
import { startYard, fillYard, finishYard } from "../organisms/yard";
import { buildStation } from "../organisms/station";
import { addDecor, addWoods } from "../land/merged";
import { buildFolk } from "../organisms/folk/folk";
import { buildDee } from "../organisms/dee";
import { startInput } from "./input";
import { startLook } from "./setLook";
import { findSpinners } from "./frame";
import { addPlinth } from "./edit/state";
import { loadNotes } from "./edit/notes";
import { openFromAddress } from "./edit/openClose";
import { countHomes, loadLayout } from "./edit/layout";
import { syncTools } from "./edit/tools";
import { CITY, countCity } from "./build/city";
import { addRing } from "./build/marks";
import { startBuild } from "./build/build";
import { Town } from "./build/Town";

const STEPS: (() => void)[] = [
  buildGround, buildRiver, buildBackdrop, buildSky, buildAir, addLights, lightNow, clearFarms, buildSpring, buildBridges, chooseSites, buildHauler,
  buildStores, buildPower, buildClinic, buildGazebo, loadFurniture, buildHome, placeTown, readyStructs, startYard, fillYard, buildStation, addDecor,
  buildFolk, buildDee, addWoods, startInput, startLook, findSpinners, addPlinth, finishYard, loadNotes, countHomes, loadLayout, syncTools,
  () => { scene.add(CITY); }, countCity, addRing, startBuild, openFromAddress,
];

export function Valley() {
  // Each step puts its models in the scene. React looks after what's there at the end, because a later step can replace an earlier one's, as your roads do the streets.
  const [models] = useState(() => { STEPS.forEach((build) => build()); return [...scene.children]; });
  return models.map((model) => (model === CITY ? <Town key="town" /> : <primitive key={model.uuid} object={model} />));
}
