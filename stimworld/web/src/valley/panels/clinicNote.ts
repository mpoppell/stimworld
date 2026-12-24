/* clinicNote (panel)
   For: the note above the clinic when a dose is due.
   Remember: it does the same as the reminder on your phone. */
import * as THREE from "three";
import { selected } from "../world/chosen";
import { applyWell, DATA } from "../world/day";
import { height } from "../world/hills";
import { LIVE, liveApi } from "../world/live";
import { $, esc } from "../world/page";
import { places } from "../world/places";
import { camera, canvas } from "../world/renderer";
import type { Dose } from "../world/types";
import { EDIT } from "../world/view";
import { rebuildClinic } from "../organisms/clinic";
import { select } from "./card";
import { drawHud } from "./hud";
import { toast } from "./toast";

/* a dose due: a note above the clinic
   It answers like the reminder on your phone: Taken logs the dose in your Wellbeing Tracker (it counts towards the
   reminder and comes off the supply), Snooze puts the reminder back 15 minutes. */
export var NOTE_READY: boolean | undefined;
 let noteKey = "";
export function drawClinicNote() {
  const el = $("#clinicNote"), due = DATA.doses.filter((x) => x.due && !x.taken);
  if (!due.length) { el.classList.remove("on"); noteKey = ""; return; }
  const x = due[0], key = due.map((d) => d.name + d.at).join();
  el.innerHTML = `<b>${esc(x.name)}${x.amount ? " " + esc(x.amount) : ""} is due</b><small>${esc(x.at)}${due.length > 1 ? `, and ${due.length - 1} more due` : ""}</small>
    <div class="acts"><button class="btn main" type="button" data-take>Taken</button>${x.reminder ? `<button class="btn" type="button" data-snooze title="Snooze 15 minutes">Snooze</button>` : ""}<button class="btn" type="button" data-see>Clinic</button></div>`;
  el.querySelector("[data-take]").onclick = () => takeDose(x.tracker!);
  if (x.reminder) el.querySelector("[data-snooze]").onclick = () => snoozeDose(x);
  el.querySelector("[data-see]").onclick = () => select("clinic");
  el.classList.add("on");
  if (key !== noteKey) { el.classList.remove("ping"); void el.offsetWidth; el.classList.add("ping"); noteKey = key; }
}
const dosePost = (body: unknown) => liveApi("api/game/dose", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
export async function takeDose(tracker: number) {
  const x = DATA.doses.find((d) => String(d.tracker) === String(tracker) && !d.taken); if (!x) return;
  if (LIVE) { try { const d = await dosePost({ tracker: x.tracker }); Object.assign(LIVE, d); applyWell(d); } catch (e: any) { toast("Wellbeing didn't take that: try again"); return; } }
  else { x.taken = true; x.due = false; x.status = "taken"; }
  if (rebuildClinic) rebuildClinic(); toast(`${x.name} logged as taken`); drawHud(); if (selected === "clinic") select("clinic");
}
async function snoozeDose(x: Dose) {
  if (LIVE) { try { const d = await dosePost({ reminder: x.reminder, answer: "snooze" }); Object.assign(LIVE, d); applyWell(d); } catch (e: any) { toast("Wellbeing didn't take that: try again"); return; } }
  x.due = false; toast(`${x.name}: reminder snoozed for 15 minutes`); drawHud(); if (selected === "clinic") select("clinic");
}
const _note = new THREE.Vector3();
export function placeClinicNote() {
  const el = $("#clinicNote"); if (!el.classList.contains("on")) return;
  const P = places.clinic; if (!P || EDIT.on) { el.style.visibility = "hidden"; return; }
  _note.set(-640, height(-640, 700) + 175, 700); P.group.localToWorld(_note); _note.project(camera);
  const r = canvas.getBoundingClientRect(), x = r.left + ((_note.x + 1) / 2) * r.width, y = r.top + ((1 - _note.y) / 2) * r.height;
  const off = _note.z > 1 || x < 0 || x > innerWidth || y < 120 || y > innerHeight - 20;
  el.style.visibility = off ? "hidden" : "visible"; el.style.left = Math.round(x) + "px"; el.style.top = Math.round(y) + "px";
}
export function startClinicNote() {
  NOTE_READY = true;  drawClinicNote();
}
