import { ui } from "../../app/state/store";
import { $ } from "../atoms/dom.js";
import { renderSettings, settingsBusy } from "./settings.js";
import { viewBlueprint } from "./blueprint.js";


/* ================= the pages that haven't moved to React, inside the place React keeps for them ================= */

function drawOldPage() {
  const page = $("#old-page");
  if (!page || page.dataset.page !== ui.view) return;  // React hasn't changed pages yet. It asks again when it has
  if (ui.view === "settings") {
    if (!settingsBusy()) renderSettings(page);
  } else if (ui.view === "blueprint") page.replaceChildren(viewBlueprint());
}

function render() {
  document.documentElement.dataset.sort = ui.sort;
  drawOldPage();
}

/* What changed while a setting was being typed waits until it's done. */
document.addEventListener("focusout", () => {
  setTimeout(() => {
    if (ui.settingsPending && ui.view === "settings" && !settingsBusy()) { ui.settingsPending = false; render(); }
  }, 0);
});

export { drawOldPage, render };
