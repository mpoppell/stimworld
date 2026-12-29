/* noticeSpot (panel)
   For: keeping each building's notification icon, and the list it opens, above that building as the view moves.
   Remember: it runs on every frame, so it moves them itself instead of drawing them again. Where a building sits is measured now and then, not every frame. */
import * as THREE from "three";
import { visibleBox } from "../world/focus";
import { places } from "../world/places";
import { camera, canvas } from "../world/renderer";
import { EDIT } from "../world/view";

const badges = new Map<string, HTMLElement>(), tops = new Map<string, { at: THREE.Vector3; frame: number }>();
let box: { el: HTMLElement; place: string } | null = null, frameNo = 0;
export const setBadge = (place: string) => (el: HTMLElement | null) => { if (el) badges.set(place, el); else badges.delete(place); };
export const setNoticeBox = (place: string) => (el: HTMLElement | null) => { box = el ? { el, place } : null; };

const spot = new THREE.Vector3();
function topOf(place: string) { // the middle of a building's roof, measured once a second or so
  const P = places[place]; if (!P) return null;
  let t = tops.get(place);
  if (!t || frameNo - t.frame > 60) { const b = visibleBox(P.group); if (b.isEmpty()) return null; t = { at: new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y + 8, (b.min.z + b.max.z) / 2), frame: frameNo }; tops.set(place, t); }
  return t.at;
}
/** Where a building's roof is on the screen, or null when it's out of sight. */
function onScreen(place: string, above: number) {
  const at = topOf(place); if (!at) return null;
  spot.copy(at).project(camera);
  const r = canvas.getBoundingClientRect(), x = r.left + ((spot.x + 1) / 2) * r.width, y = r.top + ((1 - spot.y) / 2) * r.height;
  return spot.z > 1 || x < 0 || x > innerWidth || y < above || y > innerHeight - 20 ? null : { x, y };
}
export function placeNotices() {
  frameNo++;
  badges.forEach((el, place) => {
    const p = EDIT.on ? null : onScreen(place, 60);
    el.style.visibility = p ? "visible" : "hidden";
    if (p) { el.style.left = Math.round(p.x) + "px"; el.style.top = Math.round(p.y) + "px"; }
  });
  if (!box) return;
  const el = box.el, half = el.offsetWidth / 2, p = EDIT.on ? null : onScreen(box.place, 0);
  if (!p) { el.style.visibility = "hidden"; return; }
  el.style.visibility = "visible";
  const inside = Math.max(half + 8, Math.min(innerWidth - half - 8, p.x)), y = Math.max(el.offsetHeight + 70, p.y); // by an edge the list stops, and stays on the screen
  el.style.left = Math.round(inside) + "px"; el.style.top = Math.round(y - 64) + "px"; // just above the icon
  el.style.setProperty("--tail", Math.round(Math.max(24 - half, Math.min(half - 24, p.x - inside))) + "px");
}
