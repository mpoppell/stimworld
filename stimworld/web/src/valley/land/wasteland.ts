/* wasteland (land)
   For: what's left lying about: wrecked cars, fallen poles, rubble, the railway and a broken overpass.
   Remember: everything here is merged, so it can't be moved. */
import * as THREE from "three";
import { height, riverDist, riverX } from "../world/hills";
import { hash } from "../world/random";
import { scene } from "../world/renderer";
import { claimAt, KEEP_CLEAR, roadDist, ROADS, SEGS } from "../world/streets";
import { CARS, decor, decorSet } from "../atoms/merge";
import { box, facet } from "../atoms/mesh";
import { overgrow } from "../atoms/overgrow";
import { IVY } from "../atoms/paints";
import { PAL } from "../atoms/palette";
import { RAIL_PTS, ruins, STATION, WALLS } from "../organisms/ruins/list";

/* the wasteland: wrecked cars, fallen poles, rubble, broken shells, a snapped overpass */
export function wasteland() {
  let into = decor; const to = (name: string) => (into = decorSet(name));
  const put = (geo: THREE.BufferGeometry, color: string, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0, s = 1, jit = 0.18, paint = null) => { const g = facet(geo, color, jit, Math.round(x + z), paint); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, s, s))); into.push(g); };
  // cars left where they stopped, some on their roofs
  to("cars");
  let cars = 0;
  for (let i = 0; i < 400 && cars < 46; i++) {
    const [ax, az, bx, bz] = SEGS[Math.floor(hash(i, 70) * SEGS.length)], u = hash(i, 71);
    const x = ax + (bx - ax) * u + (hash(i, 72) - 0.5) * 50, z = az + (bz - az) * u + (hash(i, 73) - 0.5) * 50;
    if (riverDist(x, z) < 40 || KEEP_CLEAR.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue;
    const y = Math.max(height(x, z), -12), ry = Math.atan2(bz - az, bx - ax) + (hash(i, 74) - 0.5) * 0.9, flip = hash(i, 75) > 0.85 ? Math.PI : 0;
    const paint = [PAL.warmBrown, PAL.camoGreen, PAL.gunmetal, PAL.dirtBrown, PAL.redBrown][i % 5];
    const car = new THREE.Group();
    car.add(box(64, 16, 26, paint, 0, 11, 0, { seed: i, jitter: 0.25 }), box(34, 13, 24, PAL.charcoal, -4, 25, 0, { seed: i + 1 })); // about 4.5 by 1.8 m
    car.rotation.set(0, -ry, flip); car.position.set(x, y + (flip ? 24 : 0), z); car.updateMatrixWorld(true);
    if (claimAt(x, z) > 0.35) continue; // nothing abandoned on claimed ground
    const owner = ruins.find((r) => Math.hypot(r.R.x - x, r.R.z - z) < r.R.r + 70);
    if (owner) { owner.root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(owner.root.matrixWorld).invert();
      car.children.forEach((ch) => { const m2 = new THREE.Mesh(ch.geometry.clone().applyMatrix4(ch.matrixWorld).applyMatrix4(inv), ch.material); m2.castShadow = m2.receiveShadow = true; owner.wild.add(m2); }); } // cleared away when that ruin is reclaimed
    else CARS.push({ m: car.matrixWorld.clone(), paint }); // drawn as instances of one car (see below)
    cars++;
  }
  // power poles along the main streets, leaning or fallen
  to("poles");
  ROADS.slice(0, 2).forEach((line, li) => line.forEach(([x0, z0], i) => {
    if (i % 3) return;
    const side = li === 0 ? -1 : 1, x = x0 + side * 42, z = z0, y = height(x, z), lean = (hash(i, li + 80) - 0.5) * 0.5, down = hash(i, li + 81) > 0.82;
    put(new THREE.BoxGeometry(6, 110, 6), PAL.camoGreen, x, y + (down ? 6 : 55), z, 0, 0, down ? 1.5 : lean);
    if (!down) put(new THREE.BoxGeometry(40, 4, 4), PAL.camoGreen, x - Math.sin(lean) * 50, y + 100, z, 0, 0, lean);
  }));
  // rubble and broken concrete shells out in the waste
  to("rubble");
  for (let i = 0; i < 900; i++) {
    const x = (hash(i, 90) - 0.5) * 6000, z = -1400 + hash(i, 91) * 3400; // rubble stays in and around the old town
    if (Math.abs(x) < 300 || riverDist(x, z) < 80 || height(x, z) > 260 || roadDist(x, z) < 110 || KEEP_CLEAR.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + 30)) continue;
    if (claimAt(x, z) > 0.15) continue;
    const y = height(x, z), h = hash(i, 92);
    if (h > 0.93) { // a broken shell: three walls of different heights
      const g = new THREE.Group(), w = 80 + hash(i, 93) * 70, c = [PAL.grey50b, PAL.grey57, PAL.grey49b][i % 3];
      const h1 = 30 + hash(i, 94) * 70, h2 = 20 + hash(i, 95) * 50, h3 = 14 + hash(i, 96) * 30; // each wall stands on the ground (sunk a little, for slopes)
      g.add(box(w, h1 + 10, 8, c, 0, h1 / 2 - 5, -w / 3), box(8, h2 + 10, w * 0.6, c, -w / 2, h2 / 2 - 5, 0), box(w * 0.4, h3 + 10, 8, c, w * 0.25, h3 / 2 - 5, w / 3));
      overgrow(g, w, h1, 8, 0.8, i, 0, 0, -w / 3);
      g.rotation.y = hash(i, 97) * 3; g.position.set(x, y, z);
      WALLS.push({ g, x, z, ry: g.rotation.y }); // placed as its own structure later, so it can be cleared and built on
    } else if (h > 0.8) put(new THREE.DodecahedronGeometry(10 + hash(i, 98) * 14, 0), [PAL.grey49b, PAL.grey49b, PAL.warmGrey][i % 3], x, y + 4, z, hash(i, 99) * 3, 0, 0, 1);
  }
  // the old overpass, snapped in the middle
  to("overpass");
  const OV = [[1820, -190], [2050, -280], [2280, -370], [2600, -500], [2830, -600]];
  OV.forEach(([x, z], i) => { const y = height(x, z); put(new THREE.BoxGeometry(22, 150, 22), PAL.grey57, x, y + 70, z, 0, 0, 0, 1, 0.12);
    if (i < OV.length - 1 && i !== 2) { const [x2, z2] = OV[i + 1]; const L = Math.hypot(x2 - x, z2 - z); put(new THREE.BoxGeometry(L + 20, 14, 70), PAL.grey57, (x + x2) / 2, y + 150, (z + z2) / 2, -Math.atan2(z2 - z, x2 - x), 0, 0, 1, 0.12); } });
  { const [x, z] = OV[2], [x2, z2] = OV[3], L = Math.hypot(x2 - x, z2 - z); put(new THREE.BoxGeometry(L * 0.7, 14, 70), PAL.grey57, x + (x2 - x) * 0.3, height(x, z) + 80, z + (z2 - z) * 0.3, -Math.atan2(z2 - z, x2 - x), 0, 0.5, 1, 0.12); }
  // a rusting water tower on the home outskirts
  to("watertower");
  { const x = -1450, z = 820, y = height(x, z);
    [[-24, -24], [24, -24], [-24, 24], [24, 24]].forEach(([a, b]) => put(new THREE.BoxGeometry(6, 150, 6), PAL.milkChocolate, x + a, y + 75, z + b));
    put(new THREE.CylinderGeometry(52, 52, 60, 10), PAL.sepia, x, y + 180, z, 0, 0, 0.06); put(new THREE.ConeGeometry(56, 26, 10), PAL.warmBrown, x, y + 223, z); }
  // an old windpump in the meadows up the valley, still turning, beside its round water tank
  to("windpump");
  { const x = riverX(-1150) - 760, z = -1150, y = height(x, z), H = 230;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => put(new THREE.CylinderGeometry(1.6, 2.4, H, 4), PAL.grey50b, x + a * 14, y + H / 2, z + b * 14, 0, b * 0.06, -a * 0.06));
    for (let i = 1; i < 5; i++) put(new THREE.BoxGeometry(28 - i * 4, 2, 28 - i * 4), PAL.grey50b, x, y + i * 46, z);
    put(new THREE.CylinderGeometry(46, 46, 34, 12), PAL.grey57, x + 90, y + 17, z + 30); put(new THREE.CylinderGeometry(48, 48, 4, 12), PAL.grey50b, x + 90, y + 36, z + 30);
    const head = new THREE.Group(); head.position.set(x, y + H + 4, z + 6);
    const rotor = new THREE.Group(); rotor.userData.spin = true;
    for (let b = 0; b < 12; b++) { const bl = box(5, 30, 1.5, PAL.white, 0, 22, 0, { jitter: 0.04 }); const arm = new THREE.Group(); arm.add(bl); arm.rotation.z = (b * Math.PI * 2) / 12; rotor.add(arm); }
    head.add(rotor, box(6, 6, 18, PAL.battleshipGrey, 0, 0, -9), box(3, 3, 60, PAL.battleshipGrey, 0, 0, -40), box(2, 26, 34, PAL.white, 0, 0, -72));
    head.userData.asset = "props:windpump"; scene.add(head); }
  // the old railway: ballast, sleepers and two rusty rails, weeds in the gravel, a buffer stop, a platform and a stranded carriage
  to("railway");
  { const P = RAIL_PTS;
    for (let i = 1; i < P.length; i++) {
      const [ax, az] = P[i - 1], [bx, bz] = P[i], ry = -Math.atan2(bz - az, bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2, y = Math.max(height(mx, mz), -10), L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
      put(new THREE.BoxGeometry(L + 1, 4, 56), i % 2 ? PAL.grey50b : PAL.grey50b, mx, y + 1, mz, ry, 0, 0, 1, 0.12); // ballast
      put(new THREE.BoxGeometry(9, 4, 46), PAL.milkChocolate, mx, y + 4, mz, ry, 0, 0, 1, 0.2); // sleeper
      [-1, 1].forEach((sd) => put(new THREE.BoxGeometry(L + 1, 4, 3.5), PAL.warmBrown, mx + nx * sd * 15, y + 7.5, mz + nz * sd * 15, ry, 0, 0, 1, 0.1)); // rails
      if (hash(i, 801) > 0.8) put(new THREE.IcosahedronGeometry(6 + hash(i, 802) * 5, 1), IVY[i % 5], mx + nx * (hash(i, 803) - 0.5) * 40, y + 6, mz + nz * (hash(i, 803) - 0.5) * 40, 0, 0, 0, 1, 0.3); // weeds
    }
    const [ex, ez] = P[P.length - 1], [px, pz] = P[P.length - 6], ry = -Math.atan2(ez - pz, ex - px), ey = height(ex, ez), dx = (ex - px) / Math.hypot(ex - px, ez - pz), dz = (ez - pz) / Math.hypot(ex - px, ez - pz);
    put(new THREE.BoxGeometry(10, 22, 50), PAL.camoGreen, ex, ey + 12, ez, ry); put(new THREE.BoxGeometry(6, 10, 54), PAL.terra, ex - dx * 6, ey + 20, ez - dz * 6, ry); // buffer stop
    const side = 1, cx = ex - dx * 160 + (-dz) * side * 62, cz = ez - dz * 160 + dx * side * 62; // platform beside the last stretch
    STATION.push({ x: cx, z: cz, ry, nx: -dz, nz: dx }); // a small station is built here (see below)
    const [qx, qz] = P[P.length - 22], [rx, rz] = P[P.length - 16], cry = -Math.atan2(rz - qz, rx - qx), kx = (qx + rx) / 2, kz = (qz + rz) / 2, ky = height(kx, kz); // a carriage left where it stopped
    to("carriage"); put(new THREE.BoxGeometry(150, 46, 48), PAL.gunmetal, kx, ky + 36, kz, cry, 0, 0.03, 1, 0.12); { const ov = new THREE.Group(); ov.position.set(kx, ky + 13, kz); ov.rotation.y = cry; overgrow(ov, 150, 46, 48, 0.95, 811); ov.userData.asset = "props:carriage"; scene.add(ov); } // the carriage: its own paint, moss and vines laid over put(new THREE.BoxGeometry(154, 8, 52), PAL.charcoalGrey, kx, ky + 62, kz, cry, 0, 0.03);
    for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(18, 14, 50), PAL.charcoal, kx + Math.cos(-cry) * (i - 2) * 26, ky + 42, kz + Math.sin(-cry) * (i - 2) * 26, cry);
  }
  // a leaning sign where the old road reaches the town
  to("sign");
  { const x = -560, z = 1270, y = height(x, z);
    put(new THREE.BoxGeometry(5, 64, 5), PAL.camoGreen, x - 26, y + 30, z, 0, 0, 0.12); put(new THREE.BoxGeometry(5, 64, 5), PAL.camoGreen, x + 26, y + 30, z, 0, 0, 0.12);
    put(new THREE.BoxGeometry(76, 32, 4), PAL.taupe, x + 4, y + 58, z, 0.2, 0, 0.12); put(new THREE.BoxGeometry(60, 5, 5), PAL.brownGrey, x + 4, y + 60, z + 2.5, 0.2, 0, 0.12); }
  // a dead billboard by the west highway
  to("billboard");
  { const x = -2300, z = 660, y = height(x, z);
    put(new THREE.BoxGeometry(6, 90, 6), PAL.camoGreen, x - 40, y + 45, z); put(new THREE.BoxGeometry(6, 90, 6), PAL.camoGreen, x + 40, y + 45, z);
    put(new THREE.BoxGeometry(120, 56, 4), PAL.ochre, x, y + 100, z, 0.3, 0, 0.08); }
}
