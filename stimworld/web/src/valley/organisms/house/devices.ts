/* devices (organism)
   For: the models of the house's lights, screens and other devices.
   Remember: which devices there are, and where, is in plan. Lit parts are kept on the device, so its state can show. */
import * as THREE from "three";
import type { Device, MeshOptions, Model } from "../../world/types";
import { addAt, mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { ROOMS } from "./plan";

const PICK_HIDE = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

/** One device's model, put on its floor, or downstairs when it's outside. */
export function buildDevice(d: Device, floors: Model[], S: number, cut: boolean) {
  const g = new THREE.Group(), [x, z, y] = d.at, f = ROOMS.find((R) => R.id === d.room)?.f ?? 0, yy = cut ? (d.cutY ?? Math.min(y, d.kind === "ac" ? 1.25 : y > 1.5 ? 1.7 : y)) : y;
  const face = d.face || [0, 1], ry = Math.atan2(face[0], face[1]);
  g.position.set(x * S, yy * S, z * S); g.rotation.y = ry + ((d.rot || 0) * Math.PI) / 180; g.scale.set(d.sx || 1, 1, d.sz || 1); g.userData.dev = d; (d.outside ? floors[0] : floors[f]).add(g);
  const part = (geo: THREE.BufferGeometry, color: string, o?: MeshOptions) => { const m = mesh(geo, color, { jitter: 0, ...o }); m.userData.dev = d; g.add(m); return m; };
  if (d.kind === "down") { g.position.set(0, (cut ? 1.75 : 2.62) * S, 0); g.rotation.y = 0; d.extra = []; d.spots.forEach(([sx, sz]: any, k: any) => { const m = part(new THREE.CylinderGeometry(0.09 * S, 0.09 * S, 0.03 * S, 12), d.tint!, { glow: true }); m.position.set(sx * S, 0, sz * S); if (k) d.extra.push(m); else d.bulb = m; }); }
  else if (d.kind === "light") { if (cut) part(new THREE.CylinderGeometry(0.005 * S, 0.005 * S, 0.5 * S, 4), PAL.darkGreyBlue).position.y = 0.25 * S; d.bulb = part(new THREE.SphereGeometry(0.14 * S, 10, 8), d.tint!, { glow: true }); }
  else if (d.kind === "plantlamp") { const a = [0, 2.1, 4.2][d.head || 0], r = [0.2, 0.14, 0.17][d.head || 0]; g.position.x += Math.cos(a) * r * S; g.position.z += Math.sin(a) * r * S;
    part(new THREE.CylinderGeometry(0.008 * S, 0.008 * S, 0.2 * S, 4), PAL.eggplant).position.set(-Math.cos(a) * r * 0.5 * S, 0.02 * S, -Math.sin(a) * r * 0.5 * S);
    d.bulb = part(new THREE.ConeGeometry(0.07 * S, 0.1 * S, 10), d.tint!, { glow: true }); d.bulb.rotation.x = Math.PI;
    addAt(g, mesh(new THREE.IcosahedronGeometry(0.11 * S, 0), PAL.emerald, { jitter: 0.2 }), 0, -0.22 * S, 0); } // a grow light with its hanging plant beneath
  else if (d.kind === "grow") { part(new THREE.CylinderGeometry(0.02 * S, 0.02 * S, 1.6 * S, 6), PAL.eggplant).position.y = 0.8 * S; part(new THREE.CylinderGeometry(0.18 * S, 0.2 * S, 0.03 * S, 10), PAL.eggplant).position.y = 0.015 * S; d.extra = [];
    [[0.5, 1.55, 0], [0.25, 1.15, 1.6], [0.35, 0.8, 3.4]].forEach(([r, y, a], k) => { const hd = part(new THREE.ConeGeometry(0.08 * S, 0.12 * S, 8), d.tint!, { glow: true }); hd.position.set(Math.cos(a) * r * 0.4 * S, y * S, Math.sin(a) * r * 0.4 * S); if (k) d.extra.push(hd); else d.bulb = hd;
      addAt(g, mesh(new THREE.IcosahedronGeometry(0.12 * S, 0), PAL.emerald, { jitter: 0.2 }), Math.cos(a) * r * 0.4 * S, (y - 0.25) * S, Math.sin(a) * r * 0.4 * S); }); } // the lamp stand with its three grow lights and hanging plants
  else if (d.kind === "ac") { part(new THREE.BoxGeometry(0.95 * S, 0.3 * S, 0.26 * S), PAL.grey94).position.z = 0.13 * S; part(new THREE.BoxGeometry(0.95 * S, 0.02 * S, 0.27 * S), PAL.grey81).position.set(0, 0.16 * S, 0.13 * S);
    d.flow = part(new THREE.ConeGeometry(0.55 * S, 1.3 * S, 16, 1, true), PAL.pureWhite); d.flow.material = new THREE.MeshBasicMaterial({ color: PAL.lightBlue, transparent: true, opacity: 0.12, depthWrite: false, side: THREE.DoubleSide }); d.flow.rotation.x = -Math.PI / 2 - 0.5; d.flow.position.set(0, -0.35 * S, 0.85 * S); /* the air it's blowing */ d.vent = part(new THREE.BoxGeometry(0.75 * S, 0.03 * S, 0.02 * S), PAL.darkGreyBlue); d.vent.position.set(0, -0.1 * S, 0.12 * S); }
  else if (d.kind === "tv") { part(new THREE.BoxGeometry(1.2 * S, 0.7 * S, 0.05 * S), PAL.eggplant); d.screen = part(new THREE.BoxGeometry(1.1 * S, 0.62 * S, 0.01 * S), PAL.charcoal); d.screen.position.z = 0.03 * S; }
  else if (d.kind === "screen") { part(new THREE.BoxGeometry(0.22 * S, 0.16 * S, 0.06 * S), PAL.eggplant); d.screen = part(new THREE.BoxGeometry(0.19 * S, 0.12 * S, 0.01 * S), PAL.charcoal); d.screen.position.z = 0.035 * S; }
  else if (d.kind === "speaker") { part(new THREE.CylinderGeometry(0.06 * S, 0.06 * S, 0.05 * S, 12), PAL.grey60); d.ring = part(new THREE.TorusGeometry(0.06 * S, 0.008 * S, 4, 16), PAL.cyan, { glow: true }); d.ring.rotation.x = Math.PI / 2; d.ring.position.y = 0.03 * S; }
  else if (d.kind === "plug" || d.kind === "router") { part(new THREE.BoxGeometry((d.kind === "router" ? 0.12 : 0.07) * S, (d.kind === "router" ? 0.18 : 0.07) * S, 0.07 * S), PAL.grey94); d.led = part(new THREE.SphereGeometry(0.018 * S, 6, 4), PAL.lightSeaGreen, { glow: true }); d.led.position.set(0, 0.03 * S, 0.04 * S); }
  else if (d.kind === "vacuum") { part(new THREE.CylinderGeometry(0.17 * S, 0.17 * S, 0.09 * S, 18), PAL.white).position.y = 0.045 * S; part(new THREE.BoxGeometry(0.3 * S, 0.12 * S, 0.08 * S), PAL.darkGreyBlue).position.set(0, 0.06 * S, -0.24 * S); d.led = part(new THREE.SphereGeometry(0.02 * S, 6, 4), PAL.lightSeaGreen, { glow: true }); d.led.position.y = 0.1 * S; }
  else if (d.kind === "dishwasher") { d.led = part(new THREE.SphereGeometry(0.03 * S, 6, 4), PAL.cyan, { glow: true }); d.led.position.set(0, 0.38 * S, 0.32 * S); part(new THREE.BoxGeometry(0.58 * S, 0.8 * S, 0.02 * S), PAL.grey78, { metal: true }).position.z = 0.31 * S; }
  else if (d.kind === "dryer") { part(new THREE.BoxGeometry(0.6 * S, 0.8 * S, 0.6 * S), PAL.grey94); d.screen = part(new THREE.CylinderGeometry(0.2 * S, 0.2 * S, 0.02 * S, 18), PAL.darkGreyBlue); d.screen.rotation.x = Math.PI / 2; d.screen.position.z = 0.31 * S; }
  else if (d.kind === "battery") { part(new THREE.BoxGeometry(0.3 * S, 0.6 * S, 0.6 * S), PAL.grey90).position.y = 0.3 * S; part(new THREE.BoxGeometry(0.2 * S, 0.55 * S, 0.45 * S), PAL.grey94).position.y = (cut ? 0.85 : 1.35) * S; d.level = part(new THREE.BoxGeometry(0.02 * S, 1.2 * S, 0.06 * S), PAL.lightSeaGreen, { glow: true }); d.level.geometry.translate(0, 0.6 * S, 0); d.level.position.set(-0.11 * S, 0.2 * S, 0.2 * S); }
  else if (d.kind === "camera") { part(new THREE.BoxGeometry(0.08 * S, 0.14 * S, 0.06 * S), PAL.eggplant); d.led = part(new THREE.SphereGeometry(0.015 * S, 6, 4), PAL.cyan, { glow: true }); d.led.position.set(0, 0.04 * S, 0.035 * S); }
  else if (d.kind === "dyson") { part(new THREE.CylinderGeometry(0.1 * S, 0.12 * S, 0.5 * S, 14), PAL.grey60, { metal: true }).position.y = 0.25 * S; const loop = part(new THREE.TorusGeometry(0.16 * S, 0.035 * S, 6, 18), PAL.darkGreyBlue); loop.position.y = 0.68 * S; }
  else if (d.kind === "projector") { part(new THREE.SphereGeometry(0.09 * S, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), PAL.eggplant); }
  else if (d.kind === "garagedoor") { if (cut) part(new THREE.BoxGeometry(2.6 * S, 0.05 * S, 0.05 * S), PAL.grey57).position.y = 0.06 * S; else { const hit = part(new THREE.BoxGeometry(2.8 * S, 2.2 * S, 0.05 * S), PAL.pureWhite); hit.material = PICK_HIDE; hit.position.y = 1.1 * S; } }
  return g;
}
