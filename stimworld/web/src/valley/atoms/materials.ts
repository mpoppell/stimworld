/* materials (atom)
   For: the surfaces everything is made of: soft light, banded light for the toy looks, and glowing.
   Remember: LIT and TOON are a pair. SWAP lists such pairs, and changing the look swaps one for the other. */
import * as THREE from "three";
import { hash } from "../world/random";
import { fade, greyOf, PAL } from "./palette";

export const LIT = new THREE.MeshLambertMaterial({ vertexColors: true }); // soft light, for the painted looks
// banded light in three steps, for the toy and pixel looks
export const TOON = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: (() => { const t = new THREE.DataTexture(new Uint8Array([95, 165, 225]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })() });
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });

/* Brush strokes, painted the way "Painting with polygons: a procedural watercolor engine" (DiVerdi, Krishnaswamy, Měch
   and Ito, 2013) builds a stroke: each splat is a polygon of ~20 vertices, laid down in several semi-transparent layers
   whose vertices are pushed outwards by a little random walk (their stand-in for pigment advection), so where the layers
   overlap the colour deepens and the edges pool darker. Hundreds of splats, drawn once into a small tiling texture, then
   projected onto every polygon from three sides: the detail costs one texture read, not geometry. */
export const BRUSH = (() => {
  const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d")!;
  g.fillStyle = PAL.pureWhite; g.fillRect(0, 0, N, N);
  const splat = (cx: number, cy: number, r: number, ang: number, el: number, seed: number) => {
    const V = 20, base = [];
    for (let i = 0; i < V; i++) { const a = (i / V) * Math.PI * 2; base.push([Math.cos(a) * r * el, Math.sin(a) * r]); }
    for (let layer = 0; layer < 5; layer++) {
      const pts = base.map(([x, y], i) => { const grow = 1 + layer * 0.07 + (hash(seed * 7 + layer, i) - 0.5) * 0.35; return [x * grow, y * grow]; }); // the random walk outwards
      for (const ox of [0, -N, N]) for (const oy of [0, -N, N]) {
        g.beginPath(); pts.forEach(([x, y], i) => { const X = cx + ox + x * Math.cos(ang) - y * Math.sin(ang), Y = cy + oy + x * Math.sin(ang) + y * Math.cos(ang); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath();
        g.fillStyle = fade(PAL.pureBlack, 0.045); g.fill(); g.strokeStyle = fade(PAL.pureBlack, 0.07); g.lineWidth = 1.1; g.stroke(); // edges pool darker
      }
    }
  };
  for (let i = 0; i < 360; i++) { // strokes: a short run of overlapping splats along a gentle curve, like a loaded brush dragged
    let x = hash(i, 1) * N, y = hash(i, 2) * N, ang = hash(i, 3) * Math.PI; const r = 6 + hash(i, 4) * 22, steps = 2 + Math.floor(hash(i, 5) * 4);
    for (let k = 0; k < steps; k++) { splat(x, y, r * (1 - k * 0.12), ang, 1.6, i * 10 + k); x += Math.cos(ang) * r * 0.9; y += Math.sin(ang) * r * 0.9; ang += (hash(i, k + 6) - 0.5) * 0.5; }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
})();
export function withBrush(mat: THREE.Material) {
  mat.onBeforeCompile = (sh: any) => {
    sh.uniforms.tBrush = { value: BRUSH };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;varying vec3 vWN;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D tBrush;varying vec3 vWP;varying vec3 vWN;\nfloat brush(float s){vec3 a=abs(vWN);a/=a.x+a.y+a.z+1e-4;return texture2D(tBrush,vWP.zy*s).r*a.x+texture2D(tBrush,vWP.xz*s).r*a.y+texture2D(tBrush,vWP.xy*s).r*a.z;}")
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat bb=brush(1./150.)*.6+brush(1./46.)*.4;diffuseColor.rgb*=.8+.32*bb;"); // two scales, so it never looks tiled
  };
  return mat;
}
withBrush(LIT);
 withBrush(TOON);
/* Wood and metal: real grain and real corrugation. Each has a soft (lambert) and a banded (toon) version, swapped with the look. */
function grainTex(kind: string) {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!;
  if (kind === "wood") { g.fillStyle = PAL.pureWhite; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) { const y = hash(i, 1) * 256; g.strokeStyle = fade(PAL.chocolate, 0.06 + hash(i, 2) * 0.14); g.lineWidth = 0.6 + hash(i, 3) * 2.2; g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= 256; x += 32) g.lineTo(x, y + Math.sin(x * 0.03 + i) * (1 + hash(i, 4) * 3)); g.stroke(); }
    for (let i = 0; i < 6; i++) { g.fillStyle = fade(PAL.chocolate, 0.25); g.beginPath(); g.ellipse(hash(i, 7) * 256, hash(i, 8) * 256, 5, 2.5, 0, 0, Math.PI * 2); g.fill(); } // knots
  } else { for (let x = 0; x < 256; x++) { const v = 0.82 + 0.18 * (0.5 + 0.5 * Math.cos((x / 256) * Math.PI * 2 * 16)); g.fillStyle = greyOf(v); g.fillRect(x, 0, 1, 256); } // corrugation ridges
    for (let i = 0; i < 30; i++) { g.fillStyle = fade(PAL.brownRed, hash(i, 2) * 0.12); g.fillRect(hash(i, 3) * 256, hash(i, 4) * 256, 2 + hash(i, 5) * 6, 20 + hash(i, 6) * 60); } } // rust runs
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export const WOODTEX = grainTex("wood"), METALTEX = grainTex("metal");
export const WOODL = withBrush(new THREE.MeshLambertMaterial({ vertexColors: true, map: WOODTEX })), WOODT = withBrush(new THREE.MeshToonMaterial({ vertexColors: true, map: WOODTEX, gradientMap: TOON.gradientMap }));
export const METL = withBrush(new THREE.MeshLambertMaterial({ vertexColors: true, map: METALTEX })), METT = withBrush(new THREE.MeshToonMaterial({ vertexColors: true, map: METALTEX, gradientMap: TOON.gradientMap }));
export const SWAP = [[LIT, TOON], [WOODL, WOODT], [METL, METT]]; // soft and banded versions of each material
