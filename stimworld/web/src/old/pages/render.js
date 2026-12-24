import { ui } from "../../app/state/store";
import { $ } from "../atoms/dom.js";
import { viewBlueprint } from "./blueprint.js";


/* ================= the pages that haven't moved to React, inside the place React keeps for them ================= */

function drawOldPage() {
  const page = $("#old-page");
  if (!page || page.dataset.page !== ui.view) return;  // React hasn't changed pages yet. It asks again when it has
  if (ui.view === "blueprint") page.replaceChildren(viewBlueprint());
}

function render() {
  document.documentElement.dataset.sort = ui.sort;
  drawOldPage();
}

export { drawOldPage, render };
