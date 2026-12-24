/* glass (organism)
   For: the house's windows, lit from inside when a room's lights are on.
   Remember: they brighten as it gets dark. */
import * as THREE from "three";
import type { Device } from "../../world/types";
import { GLASSM } from "../../atoms/glass";
import { col, PAL } from "../../atoms/palette";
import { DEVICES, ROOMS } from "./plan";

// glass per room: lit warm from inside when that room's lights are on, and more so after dark
const glassMats = () => { const see = (m: any) => { m.transparent = true; m.opacity = 0.8; m.depthWrite = false; return m; }; const o: Record<string, THREE.MeshPhongMaterial> = { _: see(GLASSM.clone()) }; ROOMS.forEach((R) => (o[R.id] = see(GLASSM.clone()))); return o; }; // windows 20% see-through
export const houseGlass = glassMats();
export const isLamp = (d: Device) => d.kind === "light" || d.kind === "grow" || d.kind === "down" || d.kind === "plantlamp";
const litRooms = () => new Set(DEVICES.filter((d) => isLamp(d) && d.on).map((d) => d.room));
export function tintGlass(mats: any, night: number) { const lit = litRooms(); ROOMS.forEach((R) => { const m = mats[R.id], on = lit.has(R.id), tint = DEVICES.find((d) => d.room === R.id && d.on && isLamp(d));
  m.emissive.copy(col(PAL.charcoal).lerp(col(on ? tint!.tint! : PAL.charcoal), on ? 0.25 + 0.75 * night : 0)); m.color.copy(col(PAL.water).lerp(col(PAL.darkTeal), on ? night * 0.7 : 0)); }); }
export const HOUSE_SCALE = 14, NORTH_TURN = Math.PI / 4 + THREE.MathUtils.degToRad(35); // the plan's north arrow points about 35° right of up the page
