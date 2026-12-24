/* overgrow (atom)
   For: moss, ivy and stains painted onto old walls.
   Remember: it's for the abandoned buildings only. */
import * as THREE from "three";
import { hash } from "../world/random";
import type { Model } from "../world/types";
import { fade, PAL } from "./palette";

/* Moss and vines on abandoned walls: flat cut-out textures laid just over the concrete, so the walls keep their own
   colour and the growth reads as leaves and strands rather than blocks. */
const OVERLAY = (() => {
  const vine = document.createElement("canvas"); vine.width = 256; vine.height = 512; let g = vine.getContext("2d")!;
  const LEAVES = [PAL.deepTeal, PAL.teal, PAL.emerald, PAL.deepTurquoise, PAL.dullGreen, PAL.charcoalGrey];
  for (let i = 0; i < 16; i++) { // strands hanging from the top edge, each a wandering stem with leaves along it
    let x = (i + hash(i, 1)) * 16, y = -4; const len = 512 * (0.3 + hash(i, 2) * 0.7);
    g.strokeStyle = PAL.darkBlueGreen; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y);
    const pts = []; while (y < len) { x += (hash(i, y) - 0.5) * 6; y += 8; g.lineTo(x, y); pts.push([x, y]); } g.stroke();
    pts.forEach(([px, py], k) => { if (hash(i * 3, k) > 0.85) return; for (const sd of [-1, 1]) { g.fillStyle = LEAVES[(i + k + (sd > 0 ? 1 : 0)) % 6]; g.beginPath(); g.ellipse(px + sd * 5, py, 6 + hash(i, k) * 3, 3.6, sd * 0.6, 0, Math.PI * 2); g.fill(); g.strokeStyle = fade(PAL.darkForestGreen, 0.5); g.lineWidth = 0.8; g.stroke(); } });
    // a heavier mat of leaves near the top, where the vine began
    for (let k = 0; k < 14; k++) { g.fillStyle = LEAVES[(i + k) % 6]; g.beginPath(); g.ellipse((i + hash(i, k + 40)) * 16 + (hash(k, i) - 0.5) * 14, hash(k, i + 5) * 60, 7, 4, hash(k, i + 9) * 3, 0, Math.PI * 2); g.fill(); }
  }
  const moss = document.createElement("canvas"); moss.width = moss.height = 256; g = moss.getContext("2d")!;
  for (let i = 0; i < 70; i++) { const cx = hash(i, 11) * 256, cy = hash(i, 12) * 256, r = 10 + hash(i, 13) * 24; // clumps, wrapped so the texture tiles
    for (let k = 0; k < 24; k++) { const a = hash(i, k) * Math.PI * 2, d = Math.sqrt(hash(k, i)) * r; for (const ox of [0, -256, 256]) for (const oy of [0, -256, 256]) {
      g.fillStyle = [PAL.teal, PAL.emerald, PAL.leaf, PAL.dullGreen, PAL.deepTeal][(i + k) % 5]; g.beginPath(); g.arc(cx + Math.cos(a) * d + ox, cy + Math.sin(a) * d + oy, 2.5 + hash(i + k, 3) * 3.5, 0, Math.PI * 2); g.fill(); } } }
  const mk = (c: HTMLCanvasElement, clampV: boolean) => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = clampV ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const mat = (t: THREE.Texture) => new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // grime: dark rain streaks running down from the roofline, the way concrete actually weathers
  const streak = document.createElement("canvas"); streak.width = 256; streak.height = 256; g = streak.getContext("2d")!;
  for (let i = 0; i < 26; i++) { const x = hash(i, 21) * 256, len = 40 + hash(i, 22) * 200, w = 2 + hash(i, 23) * 7;
    g.fillStyle = [fade(PAL.grey28, 0.85), fade(PAL.grey35, 0.8), fade(PAL.grey25, 0.9)][i % 3];
    g.beginPath(); g.moveTo(x - w / 2, 0); g.lineTo(x + w / 2, 0); g.lineTo(x + w * 0.15 + (hash(i, 24) - 0.5) * 6, len); g.lineTo(x - w * 0.15, len * 0.96); g.closePath(); g.fill(); }
  g.fillStyle = fade(PAL.grey25b, 0.9); g.fillRect(0, 0, 256, 7); // the dark band right under the roof edge
  const sparse = document.createElement("canvas"); sparse.width = sparse.height = 256; g = sparse.getContext("2d")!; // moss in a few clumps, not a carpet
  for (let i = 0; i < 9; i++) { const cx = 30 + hash(i, 31) * 196, cy = 30 + hash(i, 32) * 196, r = 8 + hash(i, 33) * 16;
    for (let k = 0; k < 18; k++) { const a = hash(i, k + 5) * Math.PI * 2, d = Math.sqrt(hash(k, i + 5)) * r; g.fillStyle = [PAL.teal, PAL.emerald, PAL.leaf, PAL.dullGreen][(i + k) % 4]; g.beginPath(); g.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2 + hash(i + k, 7) * 3, 0, Math.PI * 2); g.fill(); } }
  return { vine: mat(mk(vine, true)), moss: mat(mk(moss, false)), streak: mat(mk(streak, true)), sparse: mat(mk(sparse, false)) };
})();
/** Lay moss and vines over a box-shaped building (w×h×d, its base at y0): vines from the roofline down the walls (most on
    the shady sides), a mossy foot, and moss over the roof. */
export function overgrow(g: Model, w: number, h: number, d: number, lush: number, seed: number, x0 = 0, y0 = 0, z0 = 0) {
  // Restrained, the way weathered buildings really look: grime streaks run down from the roofline on every wall; ivy
  // only takes hold at a corner or two, rooted at the ground and thinning as it climbs; moss in a few clumps where
  // water sits (the roof, the foot of the shady walls).
  const plane = (pw: number, ph: number, mat: THREE.Material, rx = 1, ry = 1) => { const geo = new THREE.PlaneGeometry(pw, ph); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry); const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; return m; };
  for (let s = 0; s < 4; s++) {
    const fw = s % 2 ? d : w, off = (s % 2 ? w : d) / 2 + 1.4, shady = s === 0 || s === 3, ang = (s * Math.PI) / 2;
    const at = (m: Model, u: number, y: number) => { m.position.set(x0 + Math.sin(ang) * off + Math.cos(ang) * u, y0 + y, z0 + Math.cos(ang) * off - Math.sin(ang) * u); m.rotation.y = ang; g.add(m); return m; };
    const sh = Math.min(h * 0.7, 120); at(plane(fw, sh, OVERLAY.streak, fw / 200), 0, h - sh / 2 + 0.5); // grime streaks under the roofline
    if (shady && hash(seed, s * 11) < lush * 0.6) { // ivy at one corner of a shady wall, climbing from the ground
      const vw = Math.min(fw * 0.22, 40), vh = h * (0.3 + hash(seed, s * 11 + 1) * 0.35), u = (hash(seed, s * 11 + 2) > 0.5 ? 1 : -1) * (fw - vw) / 2;
      at(plane(vw, vh, OVERLAY.vine, vw / 256), u, vh / 2).rotation.z = Math.PI; } // flipped: dense at the root, thin at the tip
    if (shady) at(plane(fw * 0.6, 10, OVERLAY.sparse, fw / 260, 0.1), (hash(seed, s + 40) - 0.5) * fw * 0.3, 5); // a little moss at the foot
  }
  const roof = plane(w * 0.9, d * 0.9, OVERLAY.sparse, w / 220, d / 220); roof.rotation.x = -Math.PI / 2; roof.position.set(x0, y0 + h + 2, z0); g.add(roof);
}
