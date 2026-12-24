/* stores (organism)
   For: your supplies, piled up beside the hauler.
   Remember: update() shows the right number of crates. */
import * as THREE from "three";
import { SUPPLY } from "../world/day";
import { height, riverDist } from "../world/hills";
import { LIVE } from "../world/live";
import { $ } from "../world/page";
import { place, places } from "../world/places";
import { renderer, scene } from "../world/renderer";
import { KEEP_CLEAR, roadDist } from "../world/streets";
import type { Spot } from "../world/types";
import { concat } from "../atoms/merge";
import { mesh } from "../atoms/mesh";
import { PAL } from "../atoms/palette";
import { HQ } from "./sites";
import { select } from "../panels/card";

export var STORES_READY = false;
export let STORES!: { update: (n: number) => void; centre: () => any; MAX: number; TOP: number; };
export function buildStores() {
  /* the stores: your supplies, piled beside the hauler
     One crate for every 5 supplies, stacked on pallets in rows; spending in Build takes crates away. */
  STORES = (() => {
    const c = Math.cos(HQ.ry), sn = Math.sin(HQ.ry), at = (lx: number, lz: number) => [HQ.x + lx * c + lz * sn, HQ.z - lx * sn + lz * c];
    /* clear of the hull and its solar wing (starboard), the river and the roads: the first spot that fits */
    const SPOT = [[120, -620], [300, -600], [-120, -640], [420, -480], [40, -760]].find(([lx, lz]) => { const [x, z] = at(lx, lz);
      return riverDist(x, z) > 240 && roadDist(x, z) > 180 && !KEEP_CLEAR.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr + 120); }) || [120, -620];
    const [ox, oz] = at(...(SPOT as Spot)), y0 = height(ox, oz), root = new THREE.Group(), TH = -HQ.ry, ct = Math.cos(TH), st = Math.sin(TH);
    root.position.set(ox, y0, oz); root.rotation.y = TH;
    const groundAt = (x: number, z: number) => height(ox + x * ct + z * st, oz - x * st + z * ct) - y0; // the ground under a point of the heap

    /* A heap of supplies: wooden boxes in three sizes, bundles of planks and of pipe on pallets, sacks and barrels.
       They're stacked in bays (below), so the heap grows up and out but stays tidy enough to find things in. */
    const W = [PAL.dirt, PAL.earth, PAL.mud, PAL.mocha, PAL.dullBrown];
    const KIND: Record<string, any> = {
      big: { w: 44, d: 40, h: 34, parts: (k: number) => [[new THREE.BoxGeometry(44, 34, 40), W[k % 5], 0, 17, 0, { wood: true, seed: 40 + k }],
        [new THREE.BoxGeometry(5, 35, 41), PAL.brown, -14, 17, 0], [new THREE.BoxGeometry(5, 35, 41), PAL.brown, 14, 17, 0]] },
      med: { w: 32, d: 30, h: 24, parts: (k: number) => [[new THREE.BoxGeometry(32, 24, 30), W[(k + 1) % 5], 0, 12, 0, { wood: true, seed: 60 + k }], [new THREE.BoxGeometry(33, 4, 31), PAL.brown, 0, 21, 0]] },
      small: { w: 22, d: 22, h: 16, parts: (k: number) => [[new THREE.BoxGeometry(22, 16, 22), W[(k + 2) % 5], 0, 8, 0, { wood: true, seed: 80 + k }]] },
      planks: { w: 66, d: 36, h: 18, parts: (k: number) => [[new THREE.BoxGeometry(66, 6, 36), PAL.greenyBrown, 0, 3, 0, { wood: true, seed: 11 }],
        ...[0, 1].flatMap((L) => [0, 1, 2, 3, 4].map((i) => [new THREE.BoxGeometry(62, 6, 6), [PAL.sandBrown, PAL.camel, PAL.fawn][(i + k + L) % 3], 0, 9 + L * 6, -13 + i * 6.5, { wood: true, seed: 100 + i + k }]))] },
      pipes: { w: 66, d: 36, h: 22, parts: () => [[new THREE.BoxGeometry(66, 6, 36), PAL.greenyBrown, 0, 3, 0, { wood: true, seed: 12 }],
        ...[[-11, 11], [0, 11], [11, 11], [-5.5, 20], [5.5, 20]].map(([z, y]) => [new THREE.CylinderGeometry(5, 5, 62, 8), PAL.grey52b, 0, y, z, {}, 0, 0, Math.PI / 2])] },
      sacks: { w: 34, d: 20, h: 20, parts: (k: number) => [[-8, 5.5, 0], [8, 5.5, 1], [0, 15, 0]].map(([x, y, z]) => [new THREE.BoxGeometry(22, 11, 17), [PAL.putty, PAL.bland][k % 2], x, y, z, { seed: 120 + k }]) },
      barrel: { w: 20, d: 20, h: 26, parts: (k: number) => [[new THREE.CylinderGeometry(10, 9, 26, 10), k % 2 ? PAL.mudBrown : PAL.cadetBlue, 0, 13, 0, { seed: 140 + k }],
        [new THREE.CylinderGeometry(10.4, 10.4, 2, 10), PAL.darkBrown, 0, 6, 0], [new THREE.CylinderGeometry(10.4, 10.4, 2, 10), PAL.darkBrown, 0, 20, 0]] },
    };
    const MIX: [string, number][] = [["big", 22], ["med", 24], ["small", 20], ["planks", 12], ["pipes", 8], ["sacks", 9], ["barrel", 5]], MIXSUM = MIX.reduce((t, [, w]) => t + w, 0);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const pick = () => { let r = rnd() * MIXSUM; for (const [k, w] of MIX) if ((r -= w) < 0) return k; return "med"; };

    const MAX = 160;
    /* what each piece costs: one for every 5 supplies to begin with, then one for every 10, so the heap keeps growing for a long while */
    const COST = (i: number) => (i < 40 ? (i + 1) * 5 : 200 + (i - 39) * 10), TOP = COST(MAX - 1);
    /* Stacked the way a yard crew would: on a grid of bays, each piece square to its bay (a hair off true, by hand),
       only ever on something at least as big and flat (nothing goes on sacks, only a barrel on a barrel), filling
       the bays nearest the middle first and keeping the stacks lower towards the edge, so the heap rises in the
       middle and spreads as it grows. */
    const BAY_X = 72, BAY_Z = 48, SIGN = [-70, -150], bays: any[] = [];
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const x = i * BAY_X, z = j * BAY_Z, d = Math.hypot(x, z / 0.8);
      if (Math.hypot(x - SIGN[0], z - SIGN[1]) < 70) continue;
      const base = Math.max(...[[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]].map(([a, b]) => groundAt(x + a * BAY_X * 0.45, z + b * BAY_Z * 0.45)));
      bays.push({ x, z, d, y: base, top: null, n: 0 }); }
    bays.sort((p, q) => p.d - q.d);
    const flatTop: Record<string, number> = { big: 1, med: 1, small: 1, planks: 1, pipes: 0.5, sacks: 0, barrel: 0 };
    const canGoOn = (K: any, kind: string, top: any) => !top || (kind === "barrel" ? top.kind === "barrel" || flatTop[top.kind] === 1 : flatTop[top.kind] === 1 && K.w <= top.w + 2 && K.d <= top.d + 2);
    const pieces = [];
    for (let i = 0; i < MAX; i++) {
      const kind = pick(), K = KIND[kind], R = 70 + 22 * Math.sqrt(i);
      let best: any = null;
      for (const B of bays) {
        if (B.n >= 5 || !canGoOn(K, kind, B.top)) continue;
        const above = B.top ? B.top.y + B.top.h - B.y : 0, cone = 0.55 * (R - B.d) + 26;
        if (B.top && above + K.h > cone) continue; // too high for how far out this bay is
        if (!B.top && B.d > R) continue;
        const score = B.d * 0.5 + above * 0.9 + (B.top ? 0 : 14); // stack where it's low and central; start a new bay only when that's nearer
        if (!best || score < best.score) best = { B, score };
      }
      if (!best) best = { B: bays.find((b) => !b.top) || bays[i % bays.length] };
      const B = best.B, y = B.top ? B.top.y + B.top.h : B.y, flip = rnd() < 0.5 ? 0 : Math.PI;
      const jit = () => (rnd() - 0.5) * 3, turn = flip + (rnd() - 0.5) * 0.06;
      pieces.push({ kind, x: B.x + jit(), y: y - 0.3, z: B.z + jit(), turn, rx: 0, rz: 0, k: i });
      B.top = { kind, w: K.w, d: K.d, h: kind === "sacks" ? K.h * 0.9 : K.h, y }; B.n++;
    }
    /* merged in chunks of four, so a big heap is still only a few dozen meshes */
    const CHUNK = 4, chunks: any[] = [], tmp = new THREE.Object3D();
    for (let c0 = 0; c0 < MAX; c0 += CHUNK) {
      const g = new THREE.Group(), by = new Map();
      pieces.slice(c0, c0 + CHUNK).forEach((P) => {
        tmp.position.set(P.x, P.y, P.z); tmp.rotation.set(P.rx, P.turn, P.rz); tmp.updateMatrix();
        KIND[P.kind].parts(P.k).forEach(([geo, col, x, y, z, opts = {}, rx = 0, ry = 0, rz = 0]: any) => {
          const m = mesh(geo, col, opts); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.updateMatrix();
          const mat = new THREE.Matrix4().multiplyMatrices(tmp.matrix, m.matrix), key = m.material.uuid;
          if (!by.has(key)) by.set(key, [m.material, []]); by.get(key)[1].push(m.geometry.clone().applyMatrix4(mat));
        });
      });
      by.forEach(([mat, list]) => { const m = new THREE.Mesh(concat(list), mat); m.castShadow = m.receiveShadow = true; g.add(m); });
      g.visible = false; root.add(g); chunks.push({ g, from: c0 });
    }
    const post = mesh(new THREE.BoxGeometry(5, 70, 5), PAL.darkOlive, { wood: true }), sign = mesh(new THREE.BoxGeometry(4, 26, 56), PAL.petrol, { seed: 31 });
    const signAt: Spot = [-70, -150]; post.position.set(signAt[0], groundAt(...signAt) + 35, signAt[1]); sign.position.set(signAt[0], groundAt(...signAt) + 64, signAt[1]); root.add(post, sign);
    scene.add(root);

    let real = 0, preview: any = null, shown = -1;
    function show() {
      const n = preview ?? real, k = chunks.filter((ch) => n >= COST(ch.from)).length;
      if (k === shown) return; shown = k; chunks.forEach((ch, i) => (ch.g.visible = i < k)); renderer.shadowMap.needsUpdate = true;
    }
    const update = (n: number) => { real = n || 0; show(); };
    const centre = () => new THREE.Vector3(root.position.x, root.position.y + 40, root.position.z);
    const P = place("stores", root, { kind: "Stores", title: "Supplies", body: () => [["To build with", SUPPLY.n ?? 0], ["Earned today", LIVE && LIVE.today_points ? LIVE.today_points.total : "—"],
        ["On the heap", `${Math.min(MAX, shown * CHUNK)} of ${MAX} pieces`]],
      note: "What your work brings in: boxes, timber, pipe, sacks and barrels heaped beside the hauler. Finishing a task adds to it (low 1, normal 3, high 5, critical 8 supplies); building in Build takes from it. It's full at " + TOP + " supplies.",
      open: { label: "Build with them", fn: () => { select(null); $("#buildBtn").click(); } } });
    /* the editor's slider: see the heap at any number of supplies, without changing yours */
    places.stores.preview = { label: "Preview the heap", min: 0, max: TOP, step: 10, hint: "Slide to see the heap at that many supplies. Yours come back when you pick something else.",
      get: () => preview ?? real, set: (n) => { preview = n; show(); }, reset: () => { preview = null; show(); } };
    return { update, centre, MAX, TOP };
  })();
  STORES_READY = true;
}
