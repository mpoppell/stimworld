/* start (state)
   For: what happens once, when Stimworld opens: the theme, the first data, the page in the address (and keeping it current), and listening for changes.
   Remember: only main.tsx calls it. */
import { saveNow, unsaved } from "./edits";
import { pressed } from "./keys";
import { listen, refresh } from "./live";
import { route, syncAddress } from "./route";
import { onChange, ui } from "./store";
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
  refresh().then(() => { route(); onChange(syncAddress); });  // the address follows the view, so it can be bookmarked
  listen();
}
