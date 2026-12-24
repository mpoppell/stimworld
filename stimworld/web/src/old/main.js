import { act } from "../app/state/api";
import { listen, refresh } from "../app/state/live";
import { focusQuick, focusSearch } from "../app/state/quick";
import { route } from "../app/state/route";
import { S, onChange, ui } from "../app/state/store";
import { followTheme, isDark, setTheme } from "../app/state/theme";
import { undo, undoable } from "../app/state/undo";
import { render } from "./pages/render.js";
import { saveNow, unsaved } from "../app/state/edits";
import { closeSheet } from "../app/state/sheet";
import { sendEdits, waitingFor } from "../app/state/to-send";
import { openDialog } from "../app/state/dialogs";


/* ================= routing, keys, start ================= */

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s" && ui.openId) {
    // in a task: send what waits for Sync to … (and save anything typed); never the browser's Save page
    e.preventDefault();
    sendEdits(ui.openId);
    saveNow(ui.openId);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && (!document.querySelector("dialog[open]") || ui.dialog?.name === "palette")) {
    e.preventDefault();
    openDialog("palette", {});
    return;
  }
  if (document.querySelector("dialog[open]")) return;  // the dialog handles its own keys; Escape closes it
  const typing = e.target.matches && e.target.matches("input, textarea, select");
  if (e.key === "Escape") {
    if (typing) { e.target.blur(); return; }
    if (ui.openId || ui.openThingId) { closeSheet(); return; }
    if (ui.view === "display") location.hash = "#/today";
    if (ui.view === "week" && ui.weekDay) location.hash = "#/week";
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === "z" && !typing && undoable()) { e.preventDefault(); undo(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || !S) return;
  const go = { 1: "#/today", 2: "#/week", 3: "#/streams", 4: "#/settings", 5: "#/blueprint" }[e.key];
  if (go) { location.hash = go; return; }
  const ctx = { h: "home", w: "work", b: "both", a: "auto" }[e.key.toLowerCase()];
  if (ctx) { act("POST", "api/context", { context: ctx }); return; }
  if (e.key === "n") { e.preventDefault(); focusQuick(); return; }
  if (e.key === "/") { e.preventDefault(); focusSearch(); return; }
  if (e.key === "p") { act("POST", "api/timer/toggle"); return; }
  if (e.key === "d") setTheme(isDark() ? "light" : "dark");
});

function start() {
  onChange(render);
  followTheme();
  window.addEventListener("hashchange", route);
  window.addEventListener("beforeunload", (e) => {
    if (ui.openId) saveNow(ui.openId);
    if (ui.openId && (unsaved(ui.openId) || waitingFor(ui.openId).length)) e.preventDefault();
  });
  refresh().then(route);
  listen();
}

start();
