import { act } from "../../app/state/api";
import { addDays, dayName, shortDate, todayIso } from "../../app/state/dates";
import { ui } from "../../app/state/store";
import { el, icon, iconButton, outlined } from "../atoms/dom.js";
import { closeConnect, connectDialog } from "./connect-dialog.js";
import { drawPlanner, openPlanner } from "./planner.js";


/* Plan a task in a tap: a day, next week, a date, or a time today. */
function openPlanMenu(item) {
  const dlg = connectDialog();
  const set = (body, said) => { closeConnect(); act("PATCH", `api/items/${item.id}`, body, said); };
  const t = todayIso();
  const nextMonday = addDays(t, 7 - ((new Date(`${t}T12:00:00`).getDay() + 6) % 7));
  const opt = (text, sub, ic, fn) => el("li", {}, el("button", { type: "button", class: "state", onclick: fn }, icon(ic),
    el("span", { class: "t" }, text, sub ? el("small", {}, sub) : null)));
  const date = el("input", { type: "date", value: item.planned_day || "", "aria-label": "Pick a day",
    onchange: (e) => { if (e.target.value) set({ planned_day: e.target.value }, `${item.title}: ${dayName(e.target.value)}`); } });
  dlg.classList.add("plan-menu");
  dlg.addEventListener("close", () => dlg.classList.remove("plan-menu"), { once: true });
  dlg.replaceChildren(
    el("div", { class: "wizard-head" }, el("div", { class: "grab", "aria-hidden": "true" }),
      el("h2", { id: "connect-title" }, "When?", el("small", {}, item.title)), iconButton("close", "Close", closeConnect)),
    el("div", { class: "wizard-body" }, el("ul", { class: "pick-list choices" },
      opt("Today", null, "today", () => set({ planned_day: t }, `${item.title}: today`)),
      opt("At a time today", "Opens your day", "schedule", () => { closeConnect(); if (ui.view !== "today") location.hash = "#/today"; openPlanner(); ui.planPick = item.id; drawPlanner(); }),
      opt("Tomorrow", null, "event", () => set({ planned_day: addDays(t, 1) }, `${item.title}: tomorrow`)),
      opt("Next week", `Week of ${shortDate(nextMonday)}`, "view_week", () => set({ planned_week: nextMonday, planned_day: null }, `${item.title}: next week`)),
      item.planned_day || item.planned_week ? opt("No day", "Take it off the plan", "close", () => set({ planned_day: null, planned_week: null }, `${item.title}: no day`)) : null),
    outlined("Or pick a day", date)));
  if (!dlg.open) dlg.showModal();
}

export { openPlanMenu };
