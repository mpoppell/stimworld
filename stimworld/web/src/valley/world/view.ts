/* view (world)
   For: where the camera is and where it's heading, and moving it: fly, pan and zoom.
   Remember: change goal, never view: the frame loop eases view towards it. */
import * as THREE from "three";
import { height } from "./hills";
import { camera } from "./renderer";
import type { View } from "./types";

export const view = { target: new THREE.Vector3(-120, 460, -160), yaw: -0.16, pitch: 0.2, dist: 3900 };
export const goal = { target: view.target.clone(), yaw: view.yaw, pitch: view.pitch, dist: view.dist };
export const EDIT: any = { on: false }; // the editor (see "the editor" below) widens the camera's limits
export const lowPitch = () => (EDIT.on ? -0.3 : 0.04);
export const HOME = { target: new THREE.Vector3(-120, 460, -160), yaw: -0.16, pitch: 0.2, dist: 3900 };
export function fly(to: Partial<View>) { goal.target.copy(to.target || goal.target); if (to.yaw !== undefined) goal.yaw = to.yaw; if (to.pitch !== undefined) goal.pitch = to.pitch; if (to.dist !== undefined) goal.dist = to.dist; }
export function placeCamera() {
  const { target, yaw, pitch, dist } = view;
  camera.position.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  if (!EDIT.on) camera.position.y = Math.max(camera.position.y, height(camera.position.x, camera.position.z) + 14); // low angles never dip under the hills
  camera.lookAt(target);
}
function clampDist(v: number) { return EDIT.on ? Math.min(12000, Math.max(20, v)) : Math.min(8000, Math.max(140, v)); }
// zooming in also lowers the point the camera looks at towards the ground, so close up you're at street level
export function zoomTo(v: number) { goal.dist = clampDist(v); if (!EDIT.on) goal.target.y = height(goal.target.x, goal.target.z) + Math.min(460, goal.dist * 0.12); }
export function pan(dx: number, dy: number) {
  const k = goal.dist / 900, s = Math.sin(goal.yaw), c = Math.cos(goal.yaw);
  goal.target.x -= (dx * c + dy * s) * k; goal.target.z -= (-dx * s + dy * c) * k;
  const L = EDIT.on ? 6000 : 900; goal.target.x = Math.max(-1900 - L, Math.min(1900 + L, goal.target.x)); goal.target.z = Math.max(-1000 - L, Math.min(900 + L, goal.target.z));
}
