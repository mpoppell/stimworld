/* hud (panel)
   For: the top of the screen: the date, the chips and the water meter.
   Remember: it shows the day's data and nothing else. */
import { selected, sideTab } from "../world/chosen";
import { DATA, SUPPLY } from "../world/day";
import { LIVE, liveApi, SERVED } from "../world/live";
import { $, d, esc } from "../world/page";
import { STORES, STORES_READY } from "../organisms/stores";
import { drawClinicNote, NOTE_READY } from "./clinicNote";
import { drawList } from "./list";
import { toast } from "./toast";

export function startHud() {
  $("#dayTitle").textContent = d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  drawHud();
}
/* water from the Wellbeing Tracker: a meter towards the day's goal, and a button to add a glass */
function drawWater() {
  const box = $("#water"), w = DATA.water; box.hidden = !w; if (!w) return;
  const goal = w.goal || 8, step = w.step || 1, unit1 = step !== 1 ? w.unit : /sses$/.test(w.unit) ? w.unit.slice(0, -2) : /s$/.test(w.unit) ? w.unit.slice(0, -1) : w.unit;
  box.innerHTML = `<span class="wl"><i aria-hidden="true">💧</i>Water ${esc(w.today)} of ${esc(goal)} ${esc(w.unit)}</span>
    <span class="wbar" role="meter" aria-label="Water today" aria-valuemin="0" aria-valuemax="${esc(goal)}" aria-valuenow="${esc(w.today)}">${Array.from({ length: Math.min(12, goal) }, (_, k) => `<span class="${k < w.today ? "on" : ""}"></span>`).join("")}</span>
    <button class="btn" type="button" id="waterAdd">+${esc(step)} ${esc(unit1)}</button>`;
  $("#waterAdd").onclick = addWater;
}
async function addWater() {
  const w = DATA.water; if (!w) return; const step = w.step || 1;
  if (LIVE) {
    try { const r = await liveApi("api/wellbeing/water", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount: step }) }); DATA.water = r.water || { ...w, today: w.today + step }; }
    catch (e: any) { toast("Wellbeing didn't take that: try again"); return; }
  } else DATA.water = { ...w, today: w.today + step };
  drawHud(); if (sideTab === "colony" && !selected) drawList();
  toast(`Water logged: ${DATA.water!.today} of ${DATA.water!.goal || 8} ${DATA.water!.unit}`);
}
export function drawHud() {
  const open = DATA.tasks.filter((t) => t.stage !== "built").length, done = DATA.tasks.filter((t) => t.stage === "built").length;
  $("#dayLine").textContent = `Day ${DATA.day} in the valley`;
  const next = DATA.doses.find((x) => !x.taken);
  $("#chips").innerHTML = [
    SERVED ? `<a class="chip back" href="./" title="Back to your tasks in Stimworld">Stimworld</a>` : "",
    SUPPLY.n !== null ? `<span class="chip"><i style="background:#c9a15a"></i>Supplies ${SUPPLY.n}${LIVE && LIVE.today_points && LIVE.today_points.total ? ` (+${LIVE.today_points.total} today)` : ""}</span>` : "",
    next ? `<span class="chip"><i style="background:#82bf79"></i>${esc(next.name)} ${next.due ? "due now" : "due " + esc(next.at)}</span>` : "",
    `<span class="chip" id="shift"><i style="background:#cf8a51"></i><span id="shiftT"></span></span>`,
  ].join("");
  drawWater();
  if (STORES_READY && SUPPLY.n !== null) STORES.update(SUPPLY.n);
  if (NOTE_READY) drawClinicNote(); // a dose due shows above the clinic
}
