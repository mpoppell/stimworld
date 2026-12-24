/* kinds (organism)
   For: the list of homes by kind, and which kind suits a task.
   Remember: add a new home here to make it appear everywhere. */
import * as THREE from "three";
import { aFrame } from "./aFrame";
import { cabin } from "./cabin";
import { containerHome } from "./containerHome";
import { earthship } from "./earthship";
import { siloHome } from "./siloHome";
import { tinyHouse } from "./tinyHouse";
import { tower } from "./tower";

// What each kind of work grows into
export const BUILD: Record<string, [string, (s: number, seed: number) => THREE.Group]> = { cabin: ["Log cabin", cabin], tower: ["Timber tower", tower], earthship: ["Earthship", earthship], aframe: ["A-frame home", aFrame],
  container: ["Container home", containerHome], tiny: ["Tiny house on wheels", tinyHouse], silo: ["Silo conversion", siloHome] };
/* clearing and building: any ruin, farm, stretch of broken walls or bridge can be demolished, and something
   new chosen for the spot. Choices are kept in this browser. */
export const SITE_KINDS = ["cabin", "aframe", "tiny", "container", "earthship", "silo", "tower"];
