/* placing (tool)
   For: what the editor's buttons do to a building: put it back, swap it, remove it, or add a new one.
   Remember: they change the layout file's LAY, which is saved. */
import { changed } from "../../world/changes";
import { camera, canvas, scene } from "../../world/renderer";
import { toast } from "../../world/toast";
import type { Asset } from "../../world/types";
import { EDIT } from "../../world/view";
import { ground } from "../../land/ground";
import { BUILD } from "../../organisms/homes/kinds";
import { ADDED, LAY, makeAdded, nextAdd, ORIG, placeBuilding, saveLayout, setNextAdd } from "./layout";
import { fillCatalogue } from "./models";
import { chooseModel, frameChosen, showChosen } from "./show";
import { syncTools } from "./tools";
import { mouse, ray } from "../pick";

export function putBack(a: Asset) { delete LAY.moves[a.bkey!]; placeBuilding(a.bkey!); saveLayout(); showChosen(); frameChosen(); changed(); }
/** Another kind of building in its place. Nothing ("") brings back the original, and "none" clears the lot. */
export function swapFor(a: Asset, kind: string) {
  const key = a.bkey!;
  if (a.added) { a.added.kind = kind; scene.remove(ADDED.get(a.added.id)); ORIG.delete(key); makeAdded(a.added); }
  else if (kind) LAY.swaps[key] = kind; else delete LAY.swaps[key];
  saveLayout(); fillCatalogue(); placeBuilding(key); chooseModel({ item: a.id }, false);
}
export function removeAdded(a: Asset) {
  const en = a.added!; LAY.added = LAY.added.filter((x) => x !== en); delete LAY.moves[a.bkey!]; scene.remove(ADDED.get(en.id)); ADDED.delete(en.id); ORIG.delete(a.bkey!);
  saveLayout(); fillCatalogue(); chooseModel({ type: "homes" }, false); toast("Removed");
}
/** Adds the kind that's chosen where the map was tapped. */
export function dropNew(e: PointerEvent) {
  const r = canvas.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mouse, camera);
  const h = ray.intersectObject(ground, false)[0]; if (!h) { toast("Tap on the ground"); return; }
  const en = { id: setNextAdd(nextAdd + 1) - 1, kind: EDIT.addKind, x: Math.round(h.point.x), z: Math.round(h.point.z) };
  LAY.added.push(en); makeAdded(en); saveLayout();
  EDIT.addKind = null; EDIT.tool = "move"; syncTools(); fillCatalogue(); EDIT.open.add("homes"); EDIT.scrollTo = true; chooseModel({ item: "add:" + en.id }, false); toast(BUILD[en.kind][0] + " added");
}
