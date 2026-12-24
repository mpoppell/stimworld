/* tick (tool)
   For: what Edit does on each frame, and on a click.
   Remember: it hides what's too close to see past. */
import { reduce } from "../../world/page";
import { PICK_ONLY } from "../../world/places";
import { camera, canvas, scene } from "../../world/renderer";
import type { Model } from "../../world/types";
import { EDIT, goal } from "../../world/view";
import { BACKDROP } from "../../land/backdrop";
import { GRASS } from "../../land/grass";
import { ground } from "../../land/ground";
import { sky, sunDisc } from "../../land/sky";
import { byId, owner } from "./models";
import { dropNew } from "./placeBlock";
import { chooseModel, hideOthers, looksMats } from "./show";
import { plinth } from "./state";
import { mouse, ray, visibleChain } from "../pick";

export function setNear(n: number) { looksMats().forEach((m) => { if (m.uniforms.cNear) m.uniforms.cNear.value = n; }); }
let editFrameNo = 0;
EDIT.tick = (dt: any) => {
  if (EDIT.mode === "alone" && EDIT.keep) hideOthers(scene);
  if (EDIT.spin && !reduce) goal.yaw -= dt * 0.3;
  if (++editFrameNo % 10 === 0) EDIT.helpers.forEach((h: any) => h.update());
};

  
  function itemAt(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, camera);
    const skip = new Set([sky, sunDisc, ground, plinth, ...BACKDROP.map((L) => L.m), ...GRASS, ...EDIT.helpers]);
    const hits = ray.intersectObjects(scene.children.filter((o) => o.visible && !skip.has(o) && !o.isPoints), true).filter((h) => h.object.visible && visibleChain(h.object) && h.object.material !== PICK_ONLY && !h.object.isPoints);
    const curType = EDIT.sel ? EDIT.sel.type || (byId[EDIT.sel.item] || {}).type : null;
    for (const h of hits) for (let o: Model | null = h.object; o && o !== scene; o = o.parent) { const list = owner.get(o);
      if (list) return (EDIT.moving && list.find((x: any) => x.bkey && !x.yard)) || list.find((x: any) => x.type === curType) || list.find((x: any) => x.shown && x.shown()) || list[0]; }
    return null;
  }
EDIT.itemAt = itemAt;
EDIT.pick = (e: any) => {
  if (EDIT.adding && EDIT.addKind) { dropNew(e); return; }
  const a = itemAt(e); if (a) { EDIT.scrollTo = true; chooseModel({ item: a.id }, false); }
};
