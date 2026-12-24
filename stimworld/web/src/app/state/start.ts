/* start (state)
   For: what happens once, when Stimworld opens: the theme, the first data, the page in the address, and listening for changes.
   Remember: only main.tsx calls it. */
import { saveNow, unsaved } from "./edits";
import { pressed } from "./keys";
import { listen, refresh } from "./live";
import { route } from "./route";
import { ui } from "./store";
import { followTheme } from "./theme";
import { waitingFor } from "./to-send";

export function start(): void {
  followTheme();
  document.addEventListener("keydown", pressed);
  window.addEventListener("hashchange", route);
  window.addEventListener("beforeunload", (e) => {  // the browser asks before closing with something unsaved
    if (!ui.openId) return;
    saveNow(ui.openId);
    if (unsaved(ui.openId) || waitingFor(ui.openId).length) e.preventDefault();
  });
  refresh().then(route);
  listen();
}
