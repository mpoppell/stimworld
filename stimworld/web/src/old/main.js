import { S, listen, refresh, ui } from "./state/store.js";
import { TITLES } from "./state/names.js";
import { $, icon, isPhone } from "./atoms/dom.js";
import { act } from "./state/api.js";
import { now, todayIso } from "./state/dates.js";
import { applyTheme, setTheme } from "./state/theme.js";
import { renderSwitch, renderUndo, tickClock } from "./organisms/app-bar.js";
import { render } from "./pages/render.js";
import { mondayOf } from "./pages/week.js";
import { focusQuick, previewQuick, submitQuick } from "./organisms/quick-add.js";
import { closePanel, dirty, flushSave, pendingSyncApps, syncPanel } from "./organisms/task-sheet.js";
import { openPalette } from "./organisms/palette.js";
import { openPlanner } from "./organisms/planner.js";
import { sheetGestures } from "./state/drag.js";


/* ================= routing, keys, start ================= */

function route() {
  const [v, arg] = (location.hash.replace(/^#\/?/, "") || "today").split("/");
  ui.view = TITLES[v] ? v : "today";
  ui.weekDay = ui.view === "week" && /^\d{4}-\d{2}-\d{2}$/.test(arg || "") ? arg : null;
  if (ui.weekDay) ui.weekStart = mondayOf(ui.weekDay) === mondayOf(todayIso()) ? null : mondayOf(ui.weekDay);
  window.scrollTo({ top: 0 });
  render();
}

document.addEventListener("click", (e) => {  // a click elsewhere closes the Home/Work note or menu
  if (ui.ctxOpen && !e.target.closest("#switch")) { ui.ctxOpen = false; renderSwitch(); }
  if (ui.ctxMenu && !e.target.closest("#ctx-menu, #ctx-chip")) { ui.ctxMenu = false; renderSwitch(); }
});
document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s" && ui.openId) {
    // in a task: send what waits for Sync to … (and save anything typed); never the browser's Save page
    e.preventDefault();
    syncPanel(ui.openId);
    flushSave(ui.openId);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k" && !document.querySelector("dialog[open]:not(#palette)")) {
    e.preventDefault();
    openPalette();
    return;
  }
  if (document.querySelector("dialog[open]")) return;  // the dialog handles its own keys; Escape closes it
  const typing = e.target.matches && e.target.matches("input, textarea, select");
  if (e.key === "Escape") {
    if (typing) { e.target.blur(); return; }
    if (ui.openId || ui.openThingId) { closePanel(); return; }
    if (ui.view === "display") location.hash = "#/today";
    if (ui.view === "week" && ui.weekDay) location.hash = "#/week";
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === "z" && !typing && S && S.undo) { e.preventDefault(); act("POST", "api/undo"); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || !S) return;
  const go = { 1: "#/today", 2: "#/week", 3: "#/streams", 4: "#/settings", 5: "#/blueprint" }[e.key];
  if (go) { location.hash = go; return; }
  const ctx = { h: "home", w: "work", b: "both", a: "auto" }[e.key.toLowerCase()];
  if (ctx) { act("POST", "api/context", { context: ctx }); return; }
  if (e.key === "n") { e.preventDefault(); focusQuick(); return; }
  if (e.key === "/") { e.preventDefault(); $("#search").focus(); return; }
  if (e.key === "p") { act("POST", "api/timer/toggle"); return; }
  if (e.key === "d") setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

function start() {
  for (const node of document.querySelectorAll("[data-icon]")) node.prepend(icon(node.dataset.icon));
  for (const b of document.querySelectorAll("[data-add]")) { b.append(icon("add")); b.addEventListener("click", focusQuick); }
  for (const b of document.querySelectorAll(".icon-btn, .rail a, .navbar a")) b.classList.add("state");
  applyTheme();
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) applyTheme(); });
  setInterval(() => { if (ui.theme === "auto") applyTheme(); }, 10000);  // follows Home Assistant switching themes
  $("#theme").addEventListener("click", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));
  $("#quick").addEventListener("submit", submitQuick);
  $("#quick-input").addEventListener("input", previewQuick);
  $("#search").addEventListener("input", (e) => { ui.search = e.target.value; render(); });
  $("#undo").addEventListener("click", () => act("POST", "api/undo"));
  $("#scrim").addEventListener("click", closePanel);
  let lastY = window.scrollY;
  window.addEventListener("scroll", () => {
    const yNow = window.scrollY;
    $(".appbar").classList.toggle("scrolled", yNow > 4);
    // on a phone the top bar slips away as you scroll down, and back as you scroll up
    if (isPhone() && !ui.dragging) {
      if (yNow > lastY + 6 && yNow > 120) document.body.classList.add("bar-hidden");
      else if (yNow < lastY - 6 || yNow < 60) document.body.classList.remove("bar-hidden");
    }
    lastY = yNow;
  }, { passive: true });
  $("#phone-search").addEventListener("click", openPalette);
  sheetGestures($("#panel"));
  $("#nav-plan").addEventListener("click", (e) => { e.preventDefault(); if (ui.view !== "today") location.hash = "#/today"; openPlanner(); });
  // the add box folds away again on a phone once it's empty and you've moved on
  $("#quick-input").addEventListener("blur", () => setTimeout(() => {
    if (!$("#quick-input").value && !document.activeElement.closest?.("#quick")) document.body.classList.remove("quick-open");
  }, 200));
  window.addEventListener("hashchange", route);
  window.addEventListener("beforeunload", (e) => {
    if (ui.openId) flushSave(ui.openId);
    if (ui.openId && (dirty(ui.openId) || pendingSyncApps(ui.openId).length)) e.preventDefault();
  });
  window.addEventListener("resize", () => { if (ui.openId) $("#scrim").hidden = window.innerWidth >= 840; });
  setInterval(tickClock, 1000);
  setInterval(() => { if (S && S.undo && new Date(S.undo.expires_at) <= now()) { S.undo = null; renderUndo(); } }, 5000);
  refresh().then(route);
  listen();
}

start();
