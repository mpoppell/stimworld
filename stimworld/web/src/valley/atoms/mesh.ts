/* mesh (atom)
   For: making a model's parts: mesh for any shape, box for the usual case, and addAt to place one.
   Remember: the shape's corners get slightly uneven colours, so give things different seeds. */
import * as THREE from "three";
import { hash } from "../world/random";
import type { MeshOptions, Model, Painter } from "../world/types";
import { GLASSM, WINM } from "./glass";
import { GLOW, LIT, METL, WOODL } from "./materials";
import { col, PAL } from "./palette";

/** Low-poly finish: one colour per face, jittered a little, as in the low-poly island style. */
/** Colour a model by painting its vertices: every model gets a little light from above and a darker foot (painted
    ambient occlusion), each face a slight tone shift, and a painter function can paint detail onto faces: moss, ivy,
    rain streaks, rust, planks. The colour lives in the vertices, so none of it costs extra geometry. */
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
export function facet(geo: THREE.BufferGeometry, color: string, jitter = 0.16, s = 1, paint: Painter | null = null, shade = true) {
  if (geo.index || !geo.attributes.normal) geo.computeVertexNormals(); // smooth shading: washes, not facets
  const g = geo.index ? geo.toNonIndexed() : geo;
  const P = g.attributes.position, n = P.count, c = new Float32Array(n * 3), base = col(color);
  g.computeBoundingBox(); const y0 = g.boundingBox!.min.y, hgt = g.boundingBox!.max.y - y0, aoH = Math.max(6, Math.min(hgt * 0.3, 26));
  for (let i = 0; i < n; i += 3) {
    _a.fromBufferAttribute(P, i); _b.fromBufferAttribute(P, i + 1); _c.fromBufferAttribute(P, i + 2);
    const cx = (_a.x + _b.x + _c.x) / 3, cy = (_a.y + _b.y + _c.y) / 3, cz = (_a.z + _b.z + _c.z) / 3;
    _b.sub(_a); _c.sub(_a); _b.cross(_c).normalize();
    const fc = (paint && paint(cx, cy, cz, _b.x, _b.y, _b.z, base)) || base, k = (1 + (hash(i, s) - 0.5) * jitter) * (shade ? 1 + 0.07 * _b.y : 1);
    for (let j = 0; j < 3; j++) {
      const ao = shade && hgt > 8 ? 0.8 + 0.2 * Math.min(1, Math.max(0, (P.getY(i + j) - y0) / aoH)) : 1; // a darker foot, fading up
      c[(i + j) * 3] = fc.r * k * ao; c[(i + j) * 3 + 1] = fc.g * k * ao; c[(i + j) * 3 + 2] = fc.b * k * ao;
    }
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}
export function mesh(geo: THREE.BufferGeometry, color: string, opts: MeshOptions = {}) {
  const glass = !opts.glow && (opts.glass || color === PAL.glass);
  const mat = opts.glow ? GLOW : glass ? (opts.clear ? GLASSM : WINM) : opts.wood ? WOODL : opts.metal ? METL : LIT;
  const m = new THREE.Mesh(facet(geo, glass ? PAL.pureWhite : color, opts.jitter ?? 0.16, opts.seed ?? 1, opts.paint, !opts.glow && !glass), mat);
  m.castShadow = !opts.glow; m.receiveShadow = !opts.glow; if (opts.detail) { m.userData.detail = true; m.castShadow = false; }
  return m;
}
export function addAt(parent: Model, m: Model, x: number, y: number, z: number) { m.position.set(x, y, z); parent.add(m); return m; }
export function box(w: number, h: number, d: number, color: string, x: number, y: number, z: number, opts?: MeshOptions) { const seg = opts && opts.paint ? (v: any) => Math.max(1, Math.round(v / 8)) : () => 1; // painted boxes get a grid of faces to paint on
  const m = mesh(new THREE.BoxGeometry(w, h, d, seg(w), seg(h), seg(d)), color, opts); m.position.set(x, y, z); return m; }
