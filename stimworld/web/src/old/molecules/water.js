import { api } from "../../app/state/api";
import { toast } from "../../app/state/toast";
import { button, el, icon } from "../atoms/dom.js";


/* Water from the Wellbeing Tracker, on Today: a meter towards the day's goal, and a button to add a glass.
   Adding answers a water reminder that's waiting, the same as its +1 button on your phone. */
let WATER = null, waterAt = 0;
function loadWater(force) {
  if (!force && Date.now() - waterAt < 120000) return;
  waterAt = Date.now();
  api("GET", "api/wellbeing/water").then((r) => { WATER = r.water; paintWater(); }).catch(() => {});
}
function waterMeter() { const box = el("div", { class: "water", id: "water-meter", hidden: true }); fillWater(box); loadWater(); return box; }
function paintWater() { const box = document.getElementById("water-meter"); if (box) fillWater(box); }
function fillWater(box) {
  box.replaceChildren();
  box.hidden = !WATER;
  if (!WATER) return;
  const goal = WATER.goal || 8, step = WATER.step || 1, pct = Math.min(100, Math.round((WATER.today / goal) * 100));
  const unit1 = step !== 1 ? WATER.unit : /sses$/.test(WATER.unit) ? WATER.unit.slice(0, -2) : /s$/.test(WATER.unit) ? WATER.unit.slice(0, -1) : WATER.unit;
  box.append(icon("water_drop"),
    el("span", { class: "water-label" }, `Water: ${WATER.today} of ${goal} ${WATER.unit}`),
    el("span", { class: "water-bar", role: "meter", "aria-label": "Water today", "aria-valuemin": "0", "aria-valuemax": String(goal), "aria-valuenow": String(WATER.today) },
      el("span", { style: { width: pct + "%" } })),
    button("tonal", `+${step} ${unit1}`, addWater, { cls: "water-add" }));
}
async function addWater() {
  const step = (WATER && WATER.step) || 1;
  try {
    const r = await api("POST", "api/wellbeing/water", { amount: step });
    if (r.water) WATER = r.water; else if (WATER) WATER = { ...WATER, today: WATER.today + step };
    paintWater();
    toast(`Water logged: ${WATER.today} of ${WATER.goal || 8} ${WATER.unit}`);
  } catch (err) { toast(err.message, { error: true }); }
}

export { waterMeter };
