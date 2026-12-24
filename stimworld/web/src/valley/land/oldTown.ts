/* oldTown (land)
   For: choosing where the old town's buildings stand.
   Remember: it only decides. The ruin file builds them. */
import { height, riverDist, riverX, SPRING } from "../world/hills";
import { hash, smooth } from "../world/random";
import { clear, KEEP_CLEAR, roadDist, ROADS } from "../world/streets";
import { RUIN_TYPES } from "../organisms/ruins/kinds";
import { FARMS, RAIL_PTS, RUINS } from "../organisms/ruins/list";

export function clearFarms() {
  RAIL_PTS.forEach(([x, z], i) => { if (i % 3 === 0) clear(x, z, 55); });  clear(1400, 2200, 1000);
  FARMS.forEach((f) => { clear(f.house[0], f.house[1], 170); f.fields.forEach(([x, z, w, d]) => clear(x, z, Math.max(w, d) * 0.58)); });
}
export function placeRuins() {
  let k = 0;
  ROADS.slice(0, ROADS.length - 3).forEach((line, li) => {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], [bx, bz] = line[i], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
      for (let s = 40; s < L; s += 150 + hash(li, i) * 50) for (const side of [-1, 1]) {
        if (hash(li * 100 + i, s + side) > 0.72) continue;
        const w = 70 + hash(k, 1) * 70, d = 60 + hash(k, 2) * 50, off = 44 + 34 + d / 2; // road, then a sidewalk, then the building line
        const x = ax + dx * s - dz * side * off, z = az + dz * s + dx * side * off, r = Math.max(w, d) * 0.6;
        if (riverDist(x, z) < 70 || height(x, z) > 150 || Math.abs(x) > 1700) continue;
        // keep the whole footprint off every street (its own street is ~40 in front of it)
        const ex = dx * w / 2, ez = dz * w / 2, px = -dz * side * d / 2, pz = dx * side * d / 2;
        if ([[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => roadDist(x + a * ex + b * px, z + a * ez + b * pz) < 74)) continue;
        if (KEEP_CLEAR.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr + r)) continue;
        if (RUINS.some((o) => Math.hypot(x - o.x, z - o.z) < r + o.r)) continue;
        const t = smooth(300, 1300, Math.abs(x - riverX(z))); // taller blocks near the middle of town
        const floors = 1 + Math.floor(hash(k, 3) * (t < 0.5 ? 3 : 2)) + (hash(k, 4) > 0.9 ? 1 : 0);
        RUINS.push({ x, z, w, d, r, floors, rot: Math.atan2(dz * side, -dx * side) + Math.PI / 2 * 0, face: [dz * side, -dx * side], t, k: k++ } as any);
      }
    }
  });
  FARMS.forEach((f) => RUINS.push({ x: f.house[0], z: f.house[1], w: 90, d: 60, r: 150, floors: 1, face: [0, 1], t: 1, k: k++, farm: f } as any));
  RUINS.forEach((R) => { R.dist = Math.hypot(R.x - SPRING.x, R.z - SPRING.y); });
  RUINS.sort((a, b) => a.dist - b.dist);
  RUINS.forEach((R, i) => { R.at = 32 + i * 3; R.collapsed = !R.farm && hash(i, 7) > 0.6; }); // (the same test ruin() uses for a fallen roof)
  // each building is one of a few types, and within its type a variant: its size and whether its roof has fallen in
  const counts: Record<string, number> = {}, areas: Record<string, number[]> = {};
  RUINS.forEach((R) => { R.type = RUIN_TYPES.find((T) => T.test!(R))!; (areas[R.type.id] = areas[R.type.id] || []).push(R.w * R.d); });
  Object.values(areas).forEach((a) => a.sort((x, y) => x - y));
  RUINS.forEach((R) => { const T = R.type, a = areas[T.id], q = a.indexOf(R.w * R.d) / Math.max(1, a.length - 1); counts[T.id] = (counts[T.id] || 0) + 1;
    R.no = counts[T.id]; R.size = R.farm ? "" : q < 0.34 ? "Small" : q < 0.67 ? "Medium" : "Large";
    R.variant = R.farm ? "Farm" : `${R.size}, ${R.collapsed ? "roof fallen in" : "roof intact"}`;
    R.name = R.farm ? R.farm.name : T.name; R.label = R.farm ? R.farm.name : `${T.name} ${R.no}`; });
}
