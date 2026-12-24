/* noteSpot (panel)
   For: keeping the note about a dose above the clinic as the view moves.
   Remember: it runs on every frame, so it moves the note itself instead of drawing it again. */
import * as THREE from "three";
import { height } from "../world/hills";
import { places } from "../world/places";
import { camera, canvas } from "../world/renderer";
import { EDIT } from "../world/view";

let note: HTMLElement | null = null;
export const setNote = (el: HTMLElement | null) => { note = el; };
const spot = new THREE.Vector3();
export function placeClinicNote() {
  if (!note) return;
  const P = places.clinic; if (!P || EDIT.on) { note.style.visibility = "hidden"; return; }
  spot.set(-640, height(-640, 700) + 175, 700); P.group.localToWorld(spot); spot.project(camera);
  const r = canvas.getBoundingClientRect(), x = r.left + ((spot.x + 1) / 2) * r.width, y = r.top + ((1 - spot.y) / 2) * r.height;
  const off = spot.z > 1 || x < 0 || x > innerWidth || y < 120 || y > innerHeight - 20;
  note.style.visibility = off ? "hidden" : "visible"; note.style.left = Math.round(x) + "px"; note.style.top = Math.round(y) + "px";
}
