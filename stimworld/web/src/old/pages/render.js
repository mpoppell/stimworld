import { S, ui } from "../state/store.js";
import { TITLES } from "../state/names.js";
import { $ } from "../atoms/dom.js";
import { renderSwitch, renderTimer, renderToolbar, renderUndo } from "../organisms/app-bar.js";
import { viewWeek } from "./week.js";
import { viewToday } from "./today.js";
import { viewStreams } from "./streams.js";
import { viewDisplay } from "./wall.js";
import { renderPanel } from "../organisms/task-sheet.js";
import { renderSettings, settingsBusy } from "./settings.js";
import { drawPlanner } from "../organisms/planner.js";
import { viewBlueprint } from "./blueprint.js";
import { showFloorMap } from "../organisms/floor-map.js";


/* ================= views ================= */

function render() {
  if (!S) return;
  if (ui.dragging) { ui.renderPending = true; return; }
  ui.renderPending = false;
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
  } else {
    view.replaceChildren(ui.view === "blueprint" ? viewBlueprint() : ui.view === "streams" ? viewStreams() : ui.view === "week" ? viewWeek() : ui.view === "display" ? viewDisplay() : viewToday());
  }
  renderPanel();
  showFloorMap(ui.view === "blueprint" && ui.bpMode === "map");
  if (ui.planDay && !document.querySelector(".pl-ghost")) drawPlanner();
}

export { render };
