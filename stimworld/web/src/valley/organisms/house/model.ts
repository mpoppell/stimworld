/* model (organism)
   For: the house's model, built from its plan.
   Remember: it can be drawn whole, or cut open to show the rooms. */
import * as THREE from "three";
import type { Device, MeshOptions, Model } from "../../world/types";
import { addAt, box, mesh } from "../../atoms/mesh";
import { PAL } from "../../atoms/palette";
import { placePiece } from "./furniture";
import { DEVICES, FLOOR_H, HOUSE_WALLS, INNER, OUTER, roomOf, ROOMS } from "./plan";

/** Build one floor's shell, furniture and devices into g. S: units per metre; cut: the dollhouse version. */
export function buildHouse(S: number, cut: boolean, mats: any, plan = false) {
  const root = new THREE.Group(), floors = [new THREE.Group(), new THREE.Group()], devMeshes: any[] = [];
  floors.forEach((fg) => root.add(fg));
  const WALL_H = cut ? 1.05 : FLOOR_H, wallCol = [PAL.lightGrey, PAL.lightGrey], extCol = [PAL.burntUmber, PAL.lightPink]; // cream inside; brick outside downstairs, as on the garage front
  const rect = (g: Model, x0: number, z0: number, x1: number, z1: number, y0: number, h: number, color: string, o = {}) => { const m = box((x1 - x0) * S, h * S, (z1 - z0) * S, color, ((x0 + x1) / 2) * S, (y0 + h / 2) * S, ((z0 + z1) / 2) * S, { jitter: 0.03, ...o }); g.add(m); return m; };
  const cyl = (g: Model, x: number, z: number, y0: number, r: number, h: number, color: string, o = {}) => { const m = mesh(new THREE.CylinderGeometry(r * S, r * S, h * S, 14), color, { jitter: 0.02, ...o }); m.position.set(x * S, (y0 + h / 2) * S, z * S); g.add(m); return m; };
  // floors and room slabs
  ROOMS.forEach((R) => R.r.forEach(([a, b, c, d]) => rect(floors[R.f], a - 0.06, b - 0.06, c + 0.06, d + 0.06, -0.12, 0.12, R.floor, { seed: 3, wood: R.floor === PAL.sienna })));
  if (!cut && !plan) { rect(floors[1], 0, 0, 8.2, 5.2, -0.25, 0.25, PAL.lightPink); rect(floors[1], 0, 5.2, 4.82, 7.0, -0.25, 0.25, PAL.lightPink); } // the floor between storeys
  // walls, with door, window and glass openings
  HOUSE_WALLS.forEach((list, f) => list.forEach(([x1, z1, x2, z2, ext, open]) => {
    const L = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / L, uz = (z2 - z1) / L, t = ext ? OUTER : INNER, ang = Math.atan2(-uz, ux);
    const nx = -uz, nz = ux; // one side of the wall; windows light the room on whichever side is indoors
    const seg = (s0: number, s1: number, y0: number, y1: number, color: string, o?: MeshOptions) => { if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return; const m = box((s1 - s0) * S, (y1 - y0) * S, t * S, color, 0, 0, 0, { jitter: 0.02, ...o });
      m.position.set((x1 + ux * (s0 + s1) / 2) * S, ((y0 + y1) / 2) * S, (z1 + uz * (s0 + s1) / 2) * S); m.rotation.y = ang; floors[f].add(m); return m; };
    const col = ext && !cut ? extCol[f] : wallCol[f];
    let s = 0; const cuts = open.slice().sort((a, b) => a[0] - b[0]);
    for (const [o0, o1, kind] of cuts) {
      seg(s, o0, 0, WALL_H, col);
      const mx = x1 + ux * (o0 + o1) / 2, mz = z1 + uz * (o0 + o1) / 2, R = roomOf(f, mx + nx * 0.4, mz + nz * 0.4) || roomOf(f, mx - nx * 0.4, mz - nz * 0.4);
      const glass = (R && mats.glass[R.id]) || mats.glass._;
      if (kind === "win") { seg(o0, o1, 0, Math.min(0.9, WALL_H), col); seg(o0, o1, 0.9, 0.97, PAL.grey94); if (!cut) { seg(o0, o1, 2.1, WALL_H, col); const gl = seg(o0, o1, 0.97, 2.1, PAL.pureWhite); gl!.material = glass; } }
      else if (kind === "glass") { if (!cut) { seg(o0, o1, 2.3, WALL_H, col); const gl = seg(o0, o1, 0.02, 2.3, PAL.pureWhite); gl!.material = glass; for (let q = o0; q <= o1 + 0.01; q += (o1 - o0) / 3) seg(q - 0.03, q + 0.03, 0, 2.3, PAL.darkGreyBlue); } else seg(o0, o1, 0, 0.05, PAL.darkGreyBlue); }
      else if (kind === "door") { if (!cut) seg(o0, o1, 2.1, WALL_H, col); if (ext && !cut) seg(o0, o1, 0, 2.1, PAL.milkChocolate, { wood: true }); }
      else if (kind === "garage") { if (!cut) { seg(o0, o1, 2.2, WALL_H, col); for (let y = 0; y < 2.2; y += 0.22) seg(o0, o1, y, y + 0.2, PAL.white, { metal: true }); } else seg(o0, o1, 0, 0.08, PAL.grey57); }
      s = o1;
    }
    seg(s, L, 0, WALL_H, col);
    if (cut) seg(0, L, WALL_H, WALL_H + 0.02, PAL.dullPurple); // a dark cap where the wall is cut, so it reads as a section
  }));
  // stairs: up from the entry towards the landing
  for (let k = 0; k < 14; k++) { const z1 = 5.17 - k * 0.255, h = (k + 1) * (FLOOR_H / 14); if (cut && h > 1.6) break; // open treads, so the space underneath (Dee's dock) shows
    rect(floors[0], 3.7, z1 - 0.27, 4.72, z1, h - 0.05, 0.05, PAL.paleBrown, { wood: true }); if (k < 3) rect(floors[0], 3.7, z1 - 0.255, 4.72, z1, 0, h - 0.05, PAL.paleBrown, { wood: true }); }
  { const L = 14 * 0.255, rise = FLOOR_H, n = cut ? 8 / 14 : 1; [3.72, 4.7].forEach((x) => { const st = box(0.05 * S, 0.25 * S, (L * n + 0.3) * S, PAL.milkChocolate, 0, 0, 0, { wood: true }); st.rotation.x = Math.atan2(rise, L); st.position.set(x * S, ((rise * n) / 2) * S, (5.17 - (L * n) / 2) * S); floors[0].add(st); }); }
  // ---- furniture, from your photos: each item a named piece that Edit furniture can move, resize and turn ----
  const G0 = floors[0], G1 = floors[1], CAB = PAL.mushroom, TOP = PAL.grey88, pieces: any[] = [];
  const piece = (G: Model, id: string, name: string, fn: (g: THREE.Group) => void) => { const inner = new THREE.Group(); fn(inner); const bb = new THREE.Box3().setFromObject(inner), c = bb.getCenter(new THREE.Vector3());
    const outer = new THREE.Group(); outer.position.set(c.x, 0, c.z); inner.position.set(-c.x, 0, -c.z); outer.add(inner);
    outer.userData.piece = { id, name, base: [c.x, c.z], size: [(bb.max.x - bb.min.x) / S, (bb.max.z - bb.min.z) / S], S }; placePiece(outer); G.add(outer); pieces.push(outer); return outer; };
  // kitchen
  piece(G0, "fridge", "Fridge", (g: any) => rect(g, 5.6, 0.16, 6.18, 0.8, 0, cut ? 1.3 : 1.75, PAL.grey94));
  piece(G0, "bench-back", "Kitchen bench (back)", (g: any) => { rect(g, 6.2, 0.16, 8.08, 0.75, 0, 0.9, CAB); rect(g, 6.2, 0.14, 8.08, 0.77, 0.9, 0.04, TOP); rect(g, 6.9, 0.2, 7.4, 0.6, 0.9, 0.05, PAL.grey57, { metal: true }); if (!cut && !plan) rect(g, 6.2, 0.16, 8.08, 0.5, 1.5, 0.7, CAB); });
  piece(G0, "bench-side", "Kitchen bench (cooktop)", (g: any) => { rect(g, 7.5, 0.75, 8.08, 2.2, 0, 0.9, CAB); rect(g, 7.48, 0.75, 8.1, 2.2, 0.9, 0.04, TOP); rect(g, 7.6, 0.85, 8.0, 1.45, 0.94, 0.02, PAL.darkGreyBlue); });
  // lounge
  const COUCH = PAL.spruce;
  piece(G0, "couch", "Couch", (g: any) => { rect(g, 4.75, 3.7, 5.6, 5.7, 0, 0.42, COUCH); rect(g, 4.75, 3.7, 4.98, 5.7, 0.42, 0.42, COUCH); rect(g, 4.75, 3.7, 5.6, 3.9, 0.42, 0.22, COUCH); rect(g, 4.75, 5.5, 5.6, 5.7, 0.42, 0.22, COUCH); });
  piece(G0, "ottoman", "Ottoman", (g: any) => rect(g, 5.75, 3.55, 6.35, 4.2, 0, 0.42, PAL.terraCotta));
  piece(G0, "table", "Dining table", (g: any) => { rect(g, 6.0, 5.85, 7.1, 6.75, 0.72, 0.05, PAL.tanBrown, { wood: true }); [[6.05, 5.9], [7.0, 5.9], [6.05, 6.65], [7.0, 6.65]].forEach(([x, z]) => rect(g, x, z, x + 0.06, z + 0.06, 0, 0.72, PAL.milkChocolate, { wood: true })); });
  [[6.25, 5.5], [6.85, 5.5], [5.75, 6.3], [7.35, 6.0]].forEach(([x, z], k) => piece(G0, "chair-" + (k + 1), "Dining chair " + (k + 1), (g: any) => rect(g, x - 0.2, z - 0.2, x + 0.2, z + 0.2, 0, 0.45, PAL.dirtBrown, { wood: true })));
  piece(G0, "bookcase", "Bookcase", (g: any) => rect(g, 7.6, 6.65, 8.05, 6.98, 0, cut ? 1.0 : 1.8, PAL.tanBrown, { wood: true }));
  piece(G0, "pots", "Pot plants", (g: any) => { for (let q = 0; q < 3; q++) addAt(g, mesh(new THREE.IcosahedronGeometry(0.18 * S, 0), [PAL.emerald, PAL.dullGreen, PAL.teal][q], { jitter: 0.2 }), (5.2 + q * 0.3) * S, 0.25 * S, 6.85 * S); });
  // laundry
  piece(G0, "washer", "Washing machine", (g: any) => rect(g, 3.7, 2.3, 4.32, 2.98, 0, 0.85, PAL.grey94));
  // garage
  piece(G0, "shelf-metal", "Metal shelving", (g: any) => rect(g, 0.15, 0.4, 0.6, 6.4, 0, cut ? 1.0 : 2.0, PAL.darkGreyBlue));
  piece(G0, "shelf-timber", "Timber shelves", (g: any) => rect(g, 3.05, 0.4, 3.5, 4.8, 0, cut ? 1.0 : 2.0, PAL.dirtBrown, { wood: true }));
  piece(G0, "garage-table", "Charging table", (g: any) => { rect(g, 2.6, 5.35, 3.35, 5.95, 0.74, 0.03, PAL.grey94); [[2.62, 5.37], [3.3, 5.37], [2.62, 5.9], [3.3, 5.9]].forEach(([x, z]) => rect(g, x, z, x + 0.04, z + 0.04, 0, 0.74, PAL.white)); });
  piece(G0, "bike", "Bicycle", (g: any) => { const b = new THREE.Group(); [[0, 0], [1.05, 0]].forEach(([x]) => { const w = mesh(new THREE.TorusGeometry(0.33 * S, 0.035 * S, 5, 18), PAL.eggplant, { jitter: 0 }); w.position.set(x * S, 0.35 * S, 0); b.add(w); });
    [[0.25, 0.55, 0.62, -0.5], [0.75, 0.58, 0.55, 0.45], [0.52, 0.75, 0.6, 0], [0.55, 0.45, 0.85, 1.57]].forEach(([x, y, l, r]) => { const t2 = box(l * S, 0.04 * S, 0.04 * S, PAL.eggplant, x * S, y * S, 0); t2.rotation.z = r; b.add(t2); });
    rect(b, 0.78, -0.05, 0.98, 0.05, 0.86, 0.05, PAL.eggplant); rect(b, -0.05, -0.25, 0.05, 0.25, 0.95, 0.04, PAL.eggplant);
    b.rotation.y = Math.PI / 2 + 0.25; b.position.set(1.7 * S, 0, 4.6 * S); g.add(b); });
  // your bedroom
  piece(G1, "bed", "Bed", (g: any) => { rect(g, 5.65, 3.05, 7.15, 5.05, 0, 0.45, PAL.grey94); rect(g, 5.6, 3.05, 7.2, 4.6, 0.45, 0.1, PAL.marine); rect(g, 5.75, 4.6, 7.05, 4.95, 0.45, 0.12, PAL.lavender); });
  piece(G1, "bedside", "Bedside table", (g: any) => rect(g, 4.98, 4.6, 5.5, 5.05, 0, 0.5, PAL.tanBrown, { wood: true }));
  piece(G1, "drawers", "Chest of drawers", (g: any) => rect(g, 7.6, 0.9, 8.05, 1.75, 0, 1.1, PAL.cement, { wood: true }));
  piece(G1, "robe", "Wardrobe", (g: any) => rect(g, 5.98, 0.15, 8.05, 0.72, 0, cut ? 1.05 : 2.4, PAL.lightGrey));
  // Cosy
  piece(G1, "desk", "Desk and monitor", (g: any) => { rect(g, 0.15, 4.4, 0.95, 6.3, 0.73, 0.04, PAL.eggplant); [[0.2, 4.45], [0.85, 4.45], [0.2, 6.2], [0.85, 6.2]].forEach(([x, z]) => rect(g, x, z, x + 0.05, z + 0.05, 0, 0.73, PAL.grey94)); rect(g, 0.35, 4.75, 0.45, 5.95, 0.77, 0.42, PAL.eggplant); });
  piece(G1, "desk-chair", "Desk chair", (g: any) => { rect(g, 1.15, 5.05, 1.7, 5.6, 0, 0.48, PAL.eggplant); rect(g, 1.55, 5.05, 1.7, 5.6, 0.48, 0.7, PAL.eggplant); });
  piece(G1, "futon", "Floor futon", (g: any) => rect(g, 1.15, 2.7, 2.95, 4.25, 0, 0.28, PAL.grey31));
  piece(G1, "lap-table", "Lap table", (g: any) => rect(g, 1.6, 4.35, 2.25, 4.7, 0.3, 0.03, PAL.sandstone));
  piece(G1, "pouf", "Pouf", (g: any) => cyl(g, 3.1, 4.75, 0, 0.36, 0.4, PAL.grey31));
  piece(G1, "projector-stand", "Projector stand", (g: any) => rect(g, 0.3, 2.85, 0.6, 3.15, 0, 1.0, PAL.darkGreyBlue));
  // bathroom
  piece(G1, "vanity", "Vanity", (g: any) => rect(g, 0.2, 0.2, 1.0, 0.75, 0, 0.85, PAL.grey94));
  piece(G1, "shower", "Shower", (g: any) => rect(g, 0.2, 1.4, 1.2, 2.4, 0, 0.05, PAL.water2));
  piece(G1, "toilet", "Toilet", (g: any) => cyl(g, 2.1, 2.1, 0, 0.2, 0.42, PAL.pureWhite));
  // ---- devices ----
  const dev = (d: Device) => {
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
    devMeshes.push(g); return g;
  };
  DEVICES.filter((d) => cut || plan || d.outside || d.kind === "garagedoor" || d.kind === "camera").forEach(dev); // the valley model only shows what's outside
  if (!cut && !plan) { // roofs: hipped over the upstairs, a skillion over the downstairs bit that pokes out; tiles the colour of the render's shadow
    const hip = (x0: number, z0: number, x1: number, z1: number, y: number, h: number, color: string) => { const w = (x1 - x0) * S, d = (z1 - z0) * S, rd = Math.min(w, d) / 2, alongX = w >= d, pts: any[] = [];
      const P = (x: number, yy: number, z: number) => new THREE.Vector3(x0 * S + x, (y + yy) * S, z0 * S + z), A = P(0, 0, 0), B = P(w, 0, 0), C = P(w, 0, d), D = P(0, 0, d);
      const R1 = alongX ? P(rd, h, d / 2) : P(w / 2, h, rd), R2 = alongX ? P(w - rd, h, d / 2) : P(w / 2, h, d - rd);
      const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => pts.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      if (alongX) { tri(A, R1, B); tri(B, R1, R2); tri(D, C, R2); tri(D, R2, R1); tri(A, D, R1); tri(B, R2, C); } else { tri(A, R1, B); tri(D, C, R2); tri(A, D, R1); tri(D, R2, R1); tri(B, R1, R2); tri(B, R2, C); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); geo.computeVertexNormals();
      const m = mesh(geo, color, { jitter: 0.05 }); m.material = m.material.clone(); m.material.side = THREE.DoubleSide; root.add(m); };
    const top = 2 * FLOOR_H + 0.25;
    hip(-0.35, -0.35, 8.55, 5.55, top, 1.3, PAL.grey31); hip(-0.35, 5.0, 5.17, 7.35, top, 1.0, PAL.grey31);
    const sk = box(3.7 * S, 0.15 * S, 2.3 * S, PAL.grey31, 6.6 * S, (FLOOR_H + 0.25) * S, 6.05 * S); sk.rotation.x = 0.12; root.add(sk);
    floors[1].position.y = FLOOR_H * S;
  }
  // outside: the courtyard (paving, lawn, a fence, a small table and chairs, assumed), the front path and garden
  const out = new THREE.Group(); root.add(out);
  rect(out, 8.3, 0, 9.1, 8.4, -0.05, 0.05, PAL.cloudyBlue); rect(out, 9.1, 0, 11.3, 8.4, -0.05, 0.04, PAL.dullGreen);
  for (let z = 0; z < 8.4; z += 0.6) rect(out, 11.3, z, 11.4, z + 0.55, 0, cut ? 0.5 : 1.8, PAL.dirtBrown, { wood: true });
  cyl(out, 8.7, 3.0, 0, 0.3, 0.72, PAL.milkChocolate, { wood: true }); cyl(out, 8.7, 2.4, 0, 0.18, 0.45, PAL.milkChocolate); cyl(out, 8.7, 3.6, 0, 0.18, 0.45, PAL.milkChocolate);
  rect(out, 3.75, 6.98, 4.65, 10.0, -0.05, 0.05, PAL.cloudyBlue); rect(out, 0.2, 7.0, 3.5, 10.0, -0.05, 0.04, PAL.grey57); // front path and the driveway
  for (let k = 0; k < 6; k++) addAt(out, mesh(new THREE.IcosahedronGeometry(0.55 * S, 1), [PAL.emerald, PAL.teal, PAL.dullGreen][k % 3], { seed: 900 + k, jitter: 0.12 }), (5.2 + (k % 3) * 1.6) * S, 0.5 * S, (7.9 + Math.floor(k / 3) * 1.3) * S);
  floors[0].add(out); root.remove(out);
  return { root, floors, devMeshes, pieces };
}
const PICK_HIDE = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
