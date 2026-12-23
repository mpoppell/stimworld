import { TITLES } from "../../app/state/names";
import { onChange, ui } from "../../app/state/store";
import { $ } from "../atoms/dom.js";
import { renderSwitch, renderTimer, renderToolbar, renderUndo } from "../organisms/app-bar.js";
import { viewWeek } from "./week.js";
import { host } from "./host.js";
import { renderPanel } from "../organisms/task-sheet.js";
import { renderSettings, settingsBusy } from "./settings.js";
import { drawPlanner } from "../organisms/planner.js";
import { viewBlueprint } from "./blueprint.js";
import { showFloorMap } from "../organisms/floor-map.js";


/* ================= views ================= */

function render() {
  document.body.classList.toggle("display", ui.view === "display");
  for (const a of document.querySelectorAll("[data-view]")) {
    if (a.dataset.view === ui.view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
  }
  $("#title").textContent = TITLES[ui.view] || "Stimworld";
  renderSwitch();
  renderTimer();
  renderUndo();
  renderToolbar();
  const view = $("#view");
  if (ui.view === "settings") {
    if (!settingsBusy()) renderSettings(view);
  } else if (ui.view === "blueprint") view.replaceChildren(viewBlueprint());
  else if (ui.view === "week") view.replaceChildren(viewWeek());
  else if (view.firstChild !== host) view.replaceChildren(host);
  renderPanel();
  showFloorMap(ui.view === "blueprint" && ui.bpMode === "map");
  if (ui.planDay && !document.querySelector(".pl-ghost")) drawPlanner();
}

onChange(render);
