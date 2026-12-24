/* stone (atom)
   For: the cobbles, flagstones and the drawn surface of the town's streets.
   Remember: the pattern repeats, so its edges must join up. */
import * as THREE from "three";
import { hash } from "../world/random";
import { BRUSH, SWAP, TOON, withBrush } from "./materials";
import { fade, PAL } from "./palette";

/* streets: cobbles everywhere
   Every road in the valley, the old town's and the ones you build, is one cute cobbled street: rounded setts laid in
   rows across the carriageway, a low kerb of pale edge stones, and flagstone pavements along the town streets. One
   builder (street) makes them all, so they always match. The setts and flags are painted once into tiling textures. */
function stoneTex(kind: string) {
  const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d")!;
  // Bath's palette: setts and flags of Pennant sandstone, leaden blue-greys with the odd mauve or brown stone, beside kerbs of honey Bath stone
  // tones kept close together so a street reads as one surface, not a pattern; the joints are dark and mossy
  const flags = kind === "flag", STONES = flags ? [PAL.grey52, PAL.grey50, PAL.grey51, PAL.grey49, PAL.grey51b] : [PAL.slateGrey, PAL.dusk, PAL.denim, PAL.twilight, PAL.grey36, PAL.darkGreenBlue];
  g.fillStyle = flags ? PAL.darkTurquoise : PAL.darkGrey; g.fillRect(0, 0, N, N); // mortar, gone green with moss
  const rr = (x: number, y: number, w: number, h: number, r: number) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const stone = (x: number, y: number, w: number, h: number, i: number) => { // drawn again across each edge, so the tile wraps without a seam
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { const X = x + ox, Y = y + oy; if (X > N || Y > N || X + w < 0 || Y + h < 0) continue;
      const base = STONES[Math.floor(hash(i, 1) * STONES.length)], r = flags ? 5 : Math.min(w, h) * 0.38;
      if (!flags && hash(i, 9) > 0.985) { g.fillStyle = flags ? PAL.darkTaupe : PAL.greenBrown; rr(X, Y, w, h, r); g.fill(); g.fillStyle = fade(PAL.camo, 0.3); rr(X + w * 0.2, Y + h * 0.25, w * 0.6, h * 0.5, r * 0.5); g.fill(); continue; } // a stone gone, grass in the hole
      g.fillStyle = base; rr(X, Y, w, h, r); g.fill();
      const sh = g.createLinearGradient(X, Y, X, Y + h); sh.addColorStop(0, flags ? fade(PAL.grey97, 0.14) : fade(PAL.paleSkyBlue, 0.16)); sh.addColorStop(0.5, fade(PAL.grey97, 0)); sh.addColorStop(1, fade(PAL.chocolateBrown, 0.16)); // lit from above: a toy bevel
      g.fillStyle = sh; rr(X, Y, w, h, r); g.fill();
      if (!flags && hash(i, 7) > 0.9) { g.fillStyle = fade(PAL.drabGreen, 0.28); rr(X, Y + h * 0.6, w, h * 0.4, r * 0.6); g.fill(); } // a little moss on a few
    } };
  if (flags) { let i = 0; for (let y = 0; y < N; y += 64) { let x = (y / 64) % 2 ? -40 : 0; while (x < N) { const w = 76 + hash(i, 3) * 60; stone(x + 3, y + 3, w - 6, 58, i++); x += w; } } }
  else { let i = 0; for (let y = 0; y < N; y += 46) { let x = hash(y, 5) * -40; while (x < N) { const w = 40 + hash(i, 3) * 26; stone(x + 3.5, y + 3.5, w - 7, 39 + hash(i, 4) * 4, i++); x += w; } } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
const COBTEX = stoneTex("cobble"), FLAGTEX = stoneTex("flag");
export const COBL = withBrush(new THREE.MeshLambertMaterial({ vertexColors: true, map: COBTEX })), COBT = withBrush(new THREE.MeshToonMaterial({ vertexColors: true, map: COBTEX, gradientMap: TOON.gradientMap }));
export const FLAGL = withBrush(new THREE.MeshLambertMaterial({ vertexColors: true, map: FLAGTEX })), FLAGT = withBrush(new THREE.MeshToonMaterial({ vertexColors: true, map: FLAGTEX, gradientMap: TOON.gradientMap }));
SWAP.push([COBL, COBT], [FLAGL, FLAGT]);
/* the street network as one surface
   Streets used to be built one at a time, each with its own kerbs and pavements, and where two met their kerbs and
   flags overlapped or cut across each other. Now the whole network is one shape, the way a city builder treats roads as
   segments joined at nodes: every street's centre line goes into a distance field (how far each point is from the
   nearest road edge), with a rounded fillet worked into every inside corner. One draped surface then reads that field:
   cobbles inside the kerb line, a gutter under it, flagstones beyond on the walkable streets. The kerb stones are laid
   along the field's kerb line, and the colonists' walkways along the middle of the pavements. So junctions, corners,
   dead ends and built roads all join up smoothly by themselves, and any new road just redraws the field. */
export const NET: any = { sig: "", uTex: { value: null }, cell: 5, R: 44, mesh: null, kerbs: null, tex: null, box: new THREE.Vector4(), player: [] };
export const NET_INF = 1e20;
function netMat(base: any) { // the draped surface's look: cobbles, gutter and flags chosen per pixel from the field, then weathered
  base.onBeforeCompile = (sh: any) => {
    Object.assign(sh.uniforms, { tNet: NET.uTex, tCob: { value: COBTEX }, tFlag: { value: FLAGTEX }, tBrushN: { value: BRUSH }, netBox: { value: NET.box } });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vNW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvNW=(modelMatrix*vec4(transformed,1.)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tNet,tCob,tFlag,tBrushN;uniform vec4 netBox;varying vec3 vNW;")
      .replace("#include <map_fragment>", `
        vec4 F = texture2D(tNet, (vNW.xz - netBox.xy) / netBox.zw);
        float s = (F.r * 255. - 128.) * .5, walk = F.g;
        if (s > 37. || (walk < .5 && s > 7.)) discard;
        vec3 cob = texture2D(tCob, vNW.xz / 150.).rgb, flag = texture2D(tFlag, vNW.xz / 64.).rgb;
        vec3 c = s < 1. ? cob : s < 6.5 ? cob * .62 : flag * (s > 35. ? .82 : 1.);
        float n = texture2D(tBrushN, vNW.xz / 900.).r, n2 = texture2D(tBrushN, vNW.xz / 260. + .3).r;
        float edge = s < 1. ? clamp(1. + s / 44., 0., 1.) : clamp((s - 6.) / 31., 0., 1.) * .45;
        float moss = clamp(edge * edge * .6 + (n2 > .62 ? .22 : 0.), 0., 1.), damp = .84 + .16 * smoothstep(.3, .7, n);
        diffuseColor.rgb *= c * damp * vec3(1. - moss * .24, 1. - moss * .04, 1. - moss * .4);`);
  };
  return base;
}
export const NETL = netMat(new THREE.MeshLambertMaterial({ vertexColors: false })), NETT = netMat(new THREE.MeshToonMaterial({ gradientMap: TOON.gradientMap }));
SWAP.push([NETL, NETT]);
