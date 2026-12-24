/* light (land)
   For: the light for any time of day: the sun, the sky's light and the aurora.
   Remember: everything that changes after dark is told from here. */
import * as THREE from "three";
import { timeOfDay } from "../world/chosen";
import { d } from "../world/page";
import { smooth } from "../world/random";
import { HOOKS, renderer, scene, SMALL } from "../world/renderer";
import { WINM } from "../atoms/glass";
import { col, PAL } from "../atoms/palette";
import { CLOUD } from "./air";
import { BACKDROP, RING_C } from "./backdrop";
import { waterMat } from "./river";
import { setDUSK, skyMat, SUN_CORE, SUN_HALO, sunDisc } from "./sky";

/* light: sunlit gold by day, magenta dusk, starry teal night; follows the clock */
export const hemi = new THREE.HemisphereLight(PAL.water2, PAL.emerald, 0.72);
// the aurora's light: low from the south, green shading to violet, swelling and fading with the curtains (see frame)
export const AURORA_GLOW = col(PAL.aquamarine), AURORA = new THREE.DirectionalLight(PAL.aquaMarine, 0);
 AURORA.position.set(-400, 2600, 5200);
export function addLights() {
    scene.add(AURORA);
  scene.add(hemi, sun, sun.target);
}
export const sun = new THREE.DirectionalLight(PAL.beige, 1.15);
sun.castShadow = true;
sun.shadow.mapSize.set(SMALL ? 1024 : 2048, SMALL ? 1024 : 2048);
renderer.shadowMap.autoUpdate = false; // shadows are redrawn every few frames, not on every pass
Object.assign(sun.shadow.camera, { left: -2000, right: 2000, top: 1600, bottom: -1600, near: 100, far: 6000 });
sun.shadow.bias = -0.0004;
 sun.shadow.normalBias = 3; // pushes the lookup off the surface: no striped self-shadowing on slopes
export function lightFor(hour: number) {
  const day = smooth(5.6, 7.6, hour) * (1 - smooth(19.6, 21.2, hour)); // summer days in Melbourne: light from about 6 to past 8.30
  const dusk = Math.min(1, Math.max(0, 1 - Math.abs(hour - 20.5) / 1.6) + Math.max(0, 1 - Math.abs(hour - 6.2) / 1.4));
  sun.intensity = Math.PI * (0.28 + 0.62 * day); // three.js counts light in a unit π times smaller than it used to
  sun.color.set(col(PAL.water2).lerp(col(PAL.beige), day).lerp(col(PAL.blush), dusk * 0.6));
  hemi.intensity = Math.PI * (0.5 + 0.32 * day);
  const U = skyMat.uniforms;
  U.top.value = col(PAL.charcoal).lerp(col(PAL.cyan), day).lerp(col(PAL.darkAquamarine), dusk * 0.6); // sky: picked by hand from the palette's blue-greens, its nearest to a true blue
  U.mid.value = col(PAL.charcoal).lerp(col(PAL.water2), day).lerp(col(PAL.rose), dusk * 0.7);
  U.hor.value = col(PAL.charcoalGrey).lerp(col(PAL.pale), day).lerp(col(PAL.gold), dusk * 0.8);
  U.sunCol.value = col(PAL.water2).lerp(col(PAL.lightTan), day).lerp(col(PAL.dullOrange), dusk);
  U.night.value = 1 - smooth(0, 0.35, day + dusk * 0.3);
  HOOKS.night = U.night.value; if (HOOKS.houseGlass) HOOKS.houseGlass(HOOKS.night!); // your house's windows
  // the painted layers: their own colour by day, darker at night, hazier the further away, warmed by the horizon at dusk
  BACKDROP.forEach((L, i) => { L.mat.uniforms.tint.value.copy(L.tint).multiplyScalar(0.3 + 0.7 * day + 0.25 * dusk).lerp(AURORA_GLOW, U.night.value * (0.18 + i * 0.05)); L.mat.uniforms.hor.value.copy(U.hor.value).lerp(U.mid.value, 0.15); L.mat.uniforms.haze.value = L.haze + dusk * 0.12; });
  (scene.fog as THREE.Fog).color.copy(U.hor.value).lerp(U.mid.value, 0.35);
  CLOUD.emissive.copy(col(PAL.charcoal).lerp(col(PAL.water2), day).lerp(col(PAL.plum), dusk * 0.7));
  // The sun's path, for a Melbourne summer: the town's usual view looks north-east (straight up the valley), so north is
  // ahead and to the left, east ahead and to the right. The sun rises in the east-south-east (to the right, behind),
  // climbs high through the north in the middle of the day and sets in the west-south-west (behind, to the left).
  const N = new THREE.Vector3(-Math.SQRT1_2, 0, -Math.SQRT1_2), E = new THREE.Vector3(Math.SQRT1_2, 0, -Math.SQRT1_2);
  const t = (hour - 6) / 14.75, el = Math.sin(Math.PI * t) * 1.3 - 0.04, A = THREE.MathUtils.degToRad(118 - 236 * Math.min(1.15, Math.max(-0.15, t)));
  const dir = N.clone().multiplyScalar(Math.cos(A) * Math.cos(el)).addScaledVector(E, Math.sin(A) * Math.cos(el)).setY(Math.sin(el));
  U.sunDir.value.copy(dir);
  sun.position.set(dir.x, Math.max(dir.y, 0.32), dir.z).normalize().multiplyScalar(2200);
  sunDisc.position.copy(RING_C).addScaledVector(dir, 22000); sunDisc.visible = el > -0.12;
  SUN_CORE.color.copy(col(PAL.offWhite).lerp(col(PAL.beige), dusk * 0.8)); SUN_HALO.color.copy(U.sunCol.value).lerp(U.hor.value, 0.35).multiplyScalar(1.05);
  setDUSK(dusk);
  { const on = Math.min(1, Math.max(U.night.value, dusk * 0.9)); WINM.emissive.copy(col(PAL.charcoal).lerp(col(PAL.butterscotch), on)); WINM.color.copy(col(PAL.water).lerp(col(PAL.darkTeal), on * 0.7)); WINM.reflectivity = 0.55 * (1 - on * 0.7); }
  const nt = U.night.value; hemi.color.copy(col(PAL.water2).lerp(col(PAL.seafoamBlue), nt * 0.85)); hemi.groundColor.copy(col(PAL.emerald).lerp(col(PAL.deepTeal), nt * 0.6)); hemi.intensity += Math.PI * nt * 0.22; // aurora light over the town
  waterMat.uniforms.sunDir.value.copy(U.sunDir.value); waterMat.uniforms.sunCol.value.copy(U.sunCol.value); waterMat.uniforms.light.value = 0.55 + 0.5 * day;
}
export function lightNow() {
  lightFor(d.getHours() + d.getMinutes() / 60);
}
/** Lights the valley for the time picked in the settings. */
export function lightChosenTime() {
  const n = new Date(); lightFor(timeOfDay === "now" ? n.getHours() + n.getMinutes() / 60 : +timeOfDay); renderer.shadowMap.needsUpdate = true;
}
