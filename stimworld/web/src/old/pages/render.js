import { ui } from "../../app/state/store";
import { $ } from "../atoms/dom.js";
import { viewWeek } from "./week.js";
import { renderPanel } from "../organisms/task-sheet.js";
import { renderSettings, settingsBusy } from "./settings.js";
import { drawPlanner } from "../organisms/planner.js";
import { viewBlueprint } from "./blueprint.js";
import { showFloorMap } from "../organisms/floor-map.js";


/* ================= the pages that haven't moved to React, inside the place React keeps for them ================= */

function drawOldPage() {
  const page = $("#old-page");
  if (!page || page.dataset.page !== ui.view) return;  // React hasn't changed pages yet. It asks again when it has
  if (ui.view === "settings") {
    if (!settingsBusy()) renderSettings(page);
  } else if (ui.view === "blueprint") page.replaceChildren(viewBlueprint());
  else if (ui.view === "week") page.replaceChildren(viewWeek());
}

function render() {
  document.documentElement.dataset.sort = ui.sort;
  drawOldPage();
  renderPanel();
  showFloorMap(ui.view === "blueprint" && ui.bpMode === "map");
  if (ui.planDay && !document.querySelector(".pl-ghost")) drawPlanner();
}

export { drawOldPage, render };
