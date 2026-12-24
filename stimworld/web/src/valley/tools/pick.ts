/* pick (tool)
   For: finding what's under the pointer.
   Remember: hidden things can't be picked. */
import * as THREE from "three";
import { select } from "../world/select";
import { pickables } from "../world/places";
import { camera, canvas } from "../world/renderer";
import type { Model } from "../world/types";
import { EDIT } from "../world/view";

export const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
export function hit(e: PointerEvent) {
  const r = canvas.getBoundingClientRect();
  mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(mouse, camera);
  const h = ray.intersectObjects(pickables, false).find((x) => x.object.visible && visibleChain(x.object));
  return h ? h.object.userData.pick : null;
}
export function visibleChain(o: Model) { for (; o; o = o.parent!) if (!o.visible) return false; return true; }
let hot: any = null;
export function hover(e: PointerEvent) { if (EDIT.cityOn) { EDIT.cityHover(e); return; } const k = hit(e); if (k !== hot) { hot = k; canvas.classList.toggle("hot", !!k); } }
export function pick(e: PointerEvent) { if (EDIT.cityOn) { EDIT.cityClick(e); return; } if (EDIT.on) { EDIT.pick(e); return; } const k = hit(e); select(k); }
