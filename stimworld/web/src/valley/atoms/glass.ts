/* glass (atom)
   For: window glass and water, with a sky to reflect and slow ripples.
   Remember: anything coloured PAL.glass gets this by itself. */
import * as THREE from "three";
import { hash } from "../world/random";
import { fade, PAL } from "./palette";

/* Windows: glass with the river's colour, a little ripple in it, and the sky reflected, so they read as glass from any
   side, by day or night. The reflection comes from a small sky box painted once (sky gradient, a band of hills). */
const SKYBOX = (() => {
  const face = (top: any) => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!;
    const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, top ? PAL.bluegrey : PAL.water2); gr.addColorStop(top ? 1 : 0.55, top ? PAL.water2 : PAL.pale); if (!top) { gr.addColorStop(0.6, PAL.gunmetal); gr.addColorStop(1, PAL.emerald); }
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c; };
  const side = face(false), up = face(true);
  return new THREE.CubeTexture([side, side, up, side, side, side].map((c) => c));
})();
SKYBOX.needsUpdate = true;
export const RIPPLE = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!; g.fillStyle = PAL.pureWhite; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 60; i++) { g.strokeStyle = fade(PAL.darkBlueGrey, 0.05 + hash(i, 1) * 0.08); g.lineWidth = 1 + hash(i, 2) * 2; g.beginPath(); const y = hash(i, 3) * 128; g.moveTo(0, y); g.bezierCurveTo(40, y + (hash(i, 4) - 0.5) * 10, 90, y + (hash(i, 5) - 0.5) * 10, 128, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
export const GLASSM = new THREE.MeshPhongMaterial({ color: PAL.water, map: RIPPLE, envMap: SKYBOX, reflectivity: 0.55, combine: THREE.MixOperation, specular: PAL.pale, shininess: 90, emissive: PAL.charcoal });
export const WINM = GLASSM.clone(); // windows of lived-in homes: the same river glass, lit warm from inside at dusk and after dark (see lightFor)
