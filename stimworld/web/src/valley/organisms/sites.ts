/* sites (organism)
   For: where the headquarters and the power plant stand.
   Remember: other things are placed around these. */
import { height, riverDist } from "../world/hills";
import { KEEP_CLEAR, roadDist } from "../world/streets";
import type { Spot } from "../world/types";

export let HQ!: { x: number; z: number; ry: number; field: number[]; };
export let PWR!: { dx: number; dz: number; };
export function chooseSites() {
  /* The hauler's landing field and its solar field. The ship is turned 45° anticlockwise from facing straight up the valley;
     the solar field sits behind it and to its left (port side, by the stern). The spot is searched for: the nearest place
     where ship and field both stand clear of streets, the river, steep ground and everything already reserved. */
  HQ = (() => {
    const ry = -Math.PI / 2 + 0.12 + Math.PI / 4, c = Math.cos(ry), sn = Math.sin(ry);
    const toWorld = (x0: number, z0: number, lx: number, lz: number) => [x0 + lx * c + lz * sn, z0 - lx * sn + lz * c]; // a point in the ship's frame (nose towards −x, port towards +z)
    const FIELD = [440, 520]; // field centre in the ship's frame: astern and to port
    const ok = ([x, z]: any, pad = 0) => roadDist(x, z) > 95 + pad && riverDist(x, z) > 220 && height(x, z) < 170 && !KEEP_CLEAR.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr + 10);
    let best = null;
    for (let x = -2900; x <= -900; x += 40) for (let z = -2300; z <= -150; z += 40) {
      const d = Math.hypot(x + 1420, z + 660); if (best && d >= best.d) continue;
      const pts = []; for (let lx = -430; lx <= 470; lx += 90) for (let lz = -250; lz <= 250; lz += 125) pts.push(toWorld(x, z, lx, lz));
      const [fx, fz] = toWorld(x, z, ...(FIELD as Spot)); for (let a = 0; a < 12; a++) pts.push([fx + Math.cos(a / 2) * 390, fz + Math.sin(a / 2) * 280]); pts.push([fx, fz]);
      if (!pts.every((q) => ok(q))) continue;
      const hs = pts.map(([px, pz]) => height(px, pz)); if (Math.max(...hs) - Math.min(...hs) > 70) continue; // fairly level ground
      best = { x, z, d, fx, fz };
    }
    best = best || { x: -1420, z: -660, fx: -1300, fz: -1290 };
    return { x: best.x, z: best.z, ry, field: [best.fx, best.fz] };
  })(); PWR = { dx: HQ.field[0] + 1500, dz: HQ.field[1] - 110 }; // the power plant was laid out round (-1500, 110); move it as a whole
}
