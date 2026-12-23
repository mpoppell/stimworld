import { TITLES } from "../../app/state/names";
import { onChange, ui } from "../../app/state/store";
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

onChange(render);
