/* ground (land)
   For: the ground, and painting it: grass, worn paths, and green where the colony has spread.
   Remember: greenR is how far the green reaches. */
import * as THREE from "three";
import { height, riverDist } from "../world/hills";
import { hash, vnoise } from "../world/random";
import { scene } from "../world/renderer";
import { claimAt, greenR, roadDist } from "../world/streets";
import { LIT } from "../atoms/materials";
import { col, PAL } from "../atoms/palette";

const groundGeo = new THREE.PlaneGeometry(8800, 11200, 168, 215); // from the far end of the valley to past the front
groundGeo.translate(0, 900, 0); // (before it is laid flat: y here becomes −z)
groundGeo.rotateX(-Math.PI / 2);
{
  const p = groundGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x0 = p.getX(i), z0 = p.getZ(i), edge = Math.abs(x0) > 4390 || Math.abs(z0 + 900) > 5590;
    const x = edge ? x0 : x0 + (hash(Math.round(x0), Math.round(z0)) - 0.5) * 30, z = edge ? z0 : z0 + (hash(Math.round(z0), Math.round(x0)) - 0.5) * 30;
    p.setXYZ(i, x, height(x, z), z);
  }
}
groundGeo.computeVertexNormals();
export const ground = new THREE.Mesh(groundGeo, LIT);
ground.receiveShadow = true;
export function buildGround() {
  scene.add(ground);
  paintGround(greenR);
}
// Each patch of ground is scored once (river, roads, height, noise), so repainting as the green spreads stays cheap.
export const FACES = (() => {
  const p = groundGeo.attributes.position, n = p.count;
  const F = { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), river: new Float32Array(n), road: new Float32Array(n), n1: new Float32Array(n), n2: new Float32Array(n) };
  for (let f = 0; f < n; f++) {
    const x = p.getX(f), y = p.getY(f), z = p.getZ(f);
    F.x[f] = x; F.y[f] = y; F.z[f] = z; F.river[f] = riverDist(x, z);
    F.road[f] = Math.abs(x) < 4000 ? roadDist(x, z) : 1e4;
    F.n1[f] = vnoise(x * 0.004, z * 0.004); F.n2[f] = vnoise(x * 0.011 + 7, z * 0.011 + 3);
  }
  return F;
})();
const GROUND = {
  // unclaimed land: the same greens as the colony, greyed about 30% and a touch lighter
  dirt: col(PAL.warmGrey), walk: col(PAL.grey57), straw: col(PAL.paleOlive), olive: col(PAL.emerald), dust: col(PAL.lichen), dust2: col(PAL.lichen),
  rubble: col(PAL.grey57), scorch: col(PAL.slate), scrub: col(PAL.dullGreen), tar: col(PAL.slate),
  sage: col(PAL.dullGreen), sage2: col(PAL.dullGreen), grass: col(PAL.emerald), grass2: col(PAL.emerald), rock: col(PAL.grey57), rock2: col(PAL.battleshipGrey),
  bloom: [col(PAL.paleRose), col(PAL.lightKhaki), col(PAL.offWhite), col(PAL.water2)],
};
export function paintGround(r: number) {
  const n = FACES.x.length;
  const c = groundGeo.attributes.color || new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  const C = Object.fromEntries(Object.entries(PAL).map(([k, v]) => [k, col(v)])) as Record<keyof typeof PAL, THREE.Color>;
  const G = GROUND;
  for (let f = 0; f < n; f++) {
    const y = FACES.y[f], road = FACES.road[f], n1 = FACES.n1[f], n2 = FACES.n2[f], h1 = hash(f, 3), h2 = hash(f, 5);
    const cl = claimAt(FACES.x[f], FACES.z[f]), town = road < 280;
    let k;
    if (FACES.river[f] < 12) k = C.sand;
    else if (y > 150) { // the hillsides: wild grass with grey rock breaking through
      k = n2 > 0.64 ? (h1 > 0.5 ? G.rock : G.rock2) : h2 > 0.6 ? G.sage2 : h2 > 0.25 ? G.grass : G.olive;
    }
    else if (road < 46) k = G.tar;
    else if (road < 80) k = cl > 0.45 ? (h1 > 0.55 ? C.moss : G.walk) : h1 > 0.85 ? G.dirt : G.walk; // pavements: mossy where claimed
    else if (cl > 0.55) k = h1 > 0.7 ? C.teal : h1 > 0.35 ? C.emerald : C.moss; // claimed: deep, living green
    else if (cl > 0.3) k = h1 > 0.5 ? C.shoot : h1 > 0.25 ? C.leaf : G.straw; // the edge of the claim: fresh shoots
    else if (FACES.river[f] < 60) k = h1 > 0.55 ? G.grass2 : h1 > 0.25 ? G.olive : C.sand; // reeds on the unclaimed banks
    else if (town) k = n2 > 0.6 ? (h1 > 0.45 ? G.rubble : G.walk) : n2 < 0.22 ? (h1 > 0.5 ? G.scorch : G.rock2) : h2 > 0.62 ? G.sage : h2 > 0.3 ? G.walk : G.olive; // cracked concrete, weeds taking over
    else if (h1 > 0.975) k = G.bloom[Math.floor(h2 * 4)]; // wildflowers
    else if (n2 > 0.7) k = h1 > 0.5 ? G.rubble : G.sage;
    else if (n2 < 0.18) k = h1 > 0.5 ? G.dirt : G.straw;
    else if (n1 > 0.7) k = h1 > 0.5 ? G.grass : G.grass2; // greener hollows
    else k = h2 > 0.66 ? G.sage2 : h2 > 0.33 ? G.sage : G.dust;
    const j = 0.93 + (hash(f, 1) - 0.5) * 0.16;
    c.setXYZ(f, k.r * j, k.g * j, k.b * j);
  }
  groundGeo.setAttribute("color", c);
  c.needsUpdate = true;
}
