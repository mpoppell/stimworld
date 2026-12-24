/* finish (tool)
   For: the last touches once everything's up: sharper textures and the page's welcome going away.
   Remember: run it last. */
import * as THREE from "three";
import { changed } from "../world/changes";
import { $ } from "../world/page";
import { renderer, scene } from "../world/renderer";
import { RIPPLE } from "../atoms/glass";
import { BRUSH, METALTEX, WOODTEX } from "../atoms/materials";
import { PAINT } from "../atoms/painting";
import { REFL } from "../land/river";

export function hideLoading() {
  $("#loading").remove(); changed();
}
export function sharpen() {
 const an = Math.min(8, renderer.capabilities.getMaxAnisotropy()), seen = new Set<any>(); // full filtering on every painted texture, so far-off surfaces don't crawl
  scene.traverse((o) => { const ms: any[] = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []; ms.forEach((m) => { if (m.uniforms) Object.values(m.uniforms).forEach((u: any) => u.value && u.value.isTexture && seen.add(u.value)); ["map", "envMap"].forEach((k) => m[k] && m[k].isTexture && seen.add(m[k])); }); });
  [WOODTEX, METALTEX, RIPPLE].forEach((t) => t && t.isTexture && seen.add(t)); if (BRUSH && BRUSH.isTexture) seen.add(BRUSH);
  seen.forEach((t) => { if (t.isCubeTexture || t.isDepthTexture || t.isRenderTargetTexture || !t.image || t.image.width < 8 || t === PAINT.rt.texture || t === PAINT.rtPix.texture || t === REFL.rt.texture) return; t.anisotropy = an; if (t.magFilter !== THREE.NearestFilter) { t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; } t.needsUpdate = true; });
}
