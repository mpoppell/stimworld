/* state (tool)
   For: what Edit is doing now: what's chosen, how it's shown, and what must be put back afterwards.
   Remember: the camera and the pointer look at this too. */
import * as THREE from "three";
import { scene } from "../../world/renderer";
import { EDIT } from "../../world/view";
import { PAL } from "../../atoms/palette";
import { hemi, sun } from "../../land/light";
import { sky, sunDisc } from "../../land/sky";

/* the editor
   Every model and area in the valley, listed by type in an outliner (like a game engine's scene outliner). Pick a whole
   type to see it all together, or one item to see just that. "In the valley" frames it in place, with the rest of the
   town around it and a box drawn round it; "On its own" hides everything else and sets it on a plain stand under the
   sky, to judge it alone (like an engine's isolate or prefab mode). The time slider and Look menu relight it, Turn
   orbits it. Each item and type keeps a verdict and notes for Claude, saved in this browser and in the artifact's own
   storage ("review/notes"), so Claude can read them without copying. */

  
  EDIT.mode = "valley";
 EDIT.spin = false;
 EDIT.sel = null;
 EDIT.cur = [];
 EDIT.keep = null;
 EDIT.anc = new Set();
 EDIT.hidden = new Map();
 EDIT.helpers = [];
 EDIT.open = new Set(["land"]);
 EDIT.restore = [];
export const ALWAYS_SHOWN = new Set([sky, sunDisc, hemi, sun, sun.target]);
export const plinth = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshLambertMaterial({ color: PAL.white }));
plinth.rotation.x = -Math.PI / 2;
 plinth.receiveShadow = true;
 plinth.visible = false;
export function addPlinth() {
    scene.add(plinth);
}
 ALWAYS_SHOWN.add(plinth);
