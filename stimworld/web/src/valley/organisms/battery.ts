/* battery (organism)
   For: the solar farm and the battery's gauge.
   Remember: the gauge turns to face the main view. */
import * as THREE from "three";
import { DATA, kw, pct } from "../world/day";
import { height } from "../world/hills";
import { place } from "../world/places";
import { at, clear } from "../world/streets";
import { box, mesh } from "../atoms/mesh";
import { PAL } from "../atoms/palette";
import { PWR } from "./sites";

// the solar farm and battery: home side, just up from the settlement
export let batteryBar: THREE.Object3D, BATT: any = null;
export function aimBattery() { // keep the gauge facing the main view, however the power plant has been moved or turned
  if (!BATT) return; const o = BATT.obj; o.parent.updateMatrixWorld(true);
  const wp = new THREE.Vector3(); o.getWorldPosition(wp); const pq = new THREE.Quaternion(); o.parent.getWorldQuaternion(pq);
  o.rotation.y = Math.atan2(BATT.cam.x - wp.x, BATT.cam.z - wp.z) - new THREE.Euler().setFromQuaternion(pq, "YXZ").y; }
/** The panels, the battery and the pylon, where they stand in the valley. */
export function solarFarm(PWR = { dx: 0, dz: 0 }) {
  const g = new THREE.Group();
  // big panels in rows, every one facing north (ahead and to the left of the town's usual view) at about the latitude angle
  const NORTH = new THREE.Vector3(-Math.SQRT1_2, 0, -Math.SQRT1_2), tilt = THREE.MathUtils.degToRad(38), face = NORTH.clone().multiplyScalar(Math.sin(tilt)).setY(Math.cos(tilt)).normalize();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), face).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4));
  for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) {
    const x = -1770 + k * 128 + r * 14 + PWR.dx, z = -10 + r * 120 + PWR.dz, panel = mesh(new THREE.BoxGeometry(112, 4, 66), PAL.deepTeal, { seed: r * 5 + k, jitter: 0.06 });
    at(panel, x, z, 34); panel.quaternion.copy(turn); g.add(panel);
    const frame = mesh(new THREE.BoxGeometry(116, 2, 70), PAL.grey49b, { metal: true }); at(frame, x, z, 32); frame.quaternion.copy(turn); g.add(frame);
    [-1, 1].forEach((sd) => { const post = mesh(new THREE.BoxGeometry(5, 30, 5), PAL.slate, { metal: true }); at(post, x + sd * 30, z + sd * 30, 15); g.add(post); });
  }
  // the battery bank turns its gauge towards the valley's main view, so the charge level reads from where you usually look
  const bx = -1250 + PWR.dx, bz = 240 + PWR.dz, cam = { x: -120 + Math.sin(-0.16) * Math.cos(0.2) * 3900, z: -160 + Math.cos(-0.16) * Math.cos(0.2) * 3900 };
  const batt = new THREE.Group(); batt.position.set(bx, height(bx, bz), bz); batt.rotation.y = Math.atan2(cam.x - bx, cam.z - bz); g.add(batt); BATT = { obj: batt, cam };
  batt.add(box(80, 96, 56, PAL.white, 0, 48, 0, { jitter: 0.06 }));
  batt.add(box(58, 80, 4, PAL.charcoal, 0, 48, 28));
  batteryBar = mesh(new THREE.BoxGeometry(52, 74, 4), PAL.lightSeaGreen, { glow: true, jitter: 0 }); batteryBar.geometry.translate(0, 37, 0);
  batteryBar.position.set(0, 11, 30.5); batteryBar.scale.y = Math.max(0.02, (DATA.power.battery || 0) / 100); batt.add(batteryBar);
  const pylon = mesh(new THREE.CylinderGeometry(2, 18, 200, 4), PAL.slate); at(pylon, -1700 + PWR.dx, -40 + PWR.dz, 100); g.add(pylon);
  return g;
}
export function buildPower() {
  const g = solarFarm(PWR);
  clear(-1640 + PWR.dx, 110 + PWR.dz, 250); clear(-1330 + PWR.dx, 140 + PWR.dz, 250);
  place("power", g, { kind: "Power plant", title: "Solar and battery", body: () => [["Battery", pct(DATA.power.battery)], ["Solar now", kw(DATA.power.solar)], ["From the grid", kw(DATA.power.grid)]], note: "The panels and the battery's glowing bar follow your home's own readings." });
}
