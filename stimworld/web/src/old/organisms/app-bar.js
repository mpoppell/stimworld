import { act } from "../../app/state/api";
import { clock, now } from "../../app/state/dates";
import { refresh } from "../../app/state/live";
import { FILTERS, SORTS, label } from "../../app/state/names";
import { saved as store } from "../../app/state/saved";
import { saved } from "../../app/state/saved";
import { S, changed as render, ui } from "../../app/state/store";
import { $, button, chip, el, icon, iconButton, seg } from "../atoms/dom.js";
import { previewQuick } from "./quick-add.js";


/* ================= app bar ================= */

function onBreak() {
  const t = S.timer;
  return t.status === "running" && (t.phase === "short_break" || t.phase === "long_break");
}

function renderSwitch() {
  const ctx = S.context;
  document.documentElement.dataset.context = onBreak() ? "break" : ctx.context;
  const group = el("div", { class: "seg", role: "radiogroup", "aria-label": "Show tasks for" },
    [["home", "Home", "home"], ["work", "Work", "work"], ["both", "Both", "join"]].map(([value, text, ic]) => el("button", {
      type: "button", class: "state", role: "radio", "aria-checked": String(ctx.context === value),
      title: `${text} (${text[0]})`, onclick: () => act("POST", "api/context", { context: value }),
    }, icon(ctx.context === value ? "check" : ic), text)));
  // a small dot says how it was chosen; the why, and the way back to auto, are behind it
  const why = ctx.manual ? `Chosen by hand. Auto would show ${label(ctx.auto)}.` : `Auto: ${ctx.reason.toLowerCase()}`;
  const dot = el("button", { type: "button", class: `ctx-dot${ctx.manual ? " manual" : ""}`, title: why,
    "aria-label": ctx.manual ? "Chosen by hand: more" : "Chosen automatically: why", "aria-expanded": String(!!ui.ctxOpen),
    onclick: (e) => { e.stopPropagation(); ui.ctxOpen = !ui.ctxOpen; renderSwitch(); } }, el("span"));
  const kids = [group, dot];
  if (ui.ctxOpen) {
    kids.push(el("div", { class: "ctx-pop", role: "dialog", "aria-label": "How Home or Work is chosen" }, el("p", {}, why),
      ctx.manual ? button("text", "Back to auto", () => { ui.ctxOpen = false; act("POST", "api/context", { context: "auto" }); }) : null));
  }
  $("#switch").replaceChildren(...kids);
  // on a phone: one chip in the top bar, its menu holds the choices and the why
  const chipBtn = $("#ctx-chip");
  const ic = { home: "home", work: "work", both: "join" }[ctx.context];
  chipBtn.replaceChildren(icon(ic), el("span", {}, label(ctx.context)), ctx.manual ? el("span", { class: "mdot", "aria-hidden": "true" }) : null, icon("expand_more"));
  chipBtn.setAttribute("aria-label", `Showing ${label(ctx.context)}${ctx.manual ? ", chosen by hand" : ", automatically"}. Change`);
  chipBtn.setAttribute("aria-expanded", String(!!ui.ctxMenu));
  chipBtn.onclick = (e) => { e.stopPropagation(); ui.ctxMenu = !ui.ctxMenu; renderSwitch(); };
  let menu = $("#ctx-menu");
  if (menu) menu.remove();
  if (ui.ctxMenu) {
    const pickCtx = (c) => { ui.ctxMenu = false; act("POST", "api/context", { context: c }); };
    menu = el("div", { id: "ctx-menu", class: "ctx-menu", role: "menu" },
      el("p", {}, why),
      [["home", "Home", "home"], ["work", "Work", "work"], ["both", "Both", "join"], ["auto", "Auto", "autorenew"]].map(([v, text, i]) =>
        el("button", { type: "button", role: "menuitemradio", "aria-checked": String(v === "auto" ? !ctx.manual : ctx.manual && ctx.context === v),
          onclick: () => pickCtx(v) }, icon(i), el("span", {}, text), (v === "auto" ? !ctx.manual : ctx.manual && ctx.context === v) ? icon("check", "tick") : null)));
    document.body.append(menu);
  }
}

function timerItem() {
  return S.timer.item_id ? S.items.find((i) => i.id === S.timer.item_id) : null;
}
function timerRemaining() {
  const t = S.timer;
  if (t.status === "running" && t.ends_at) return (new Date(t.ends_at) - now()) / 1000;
  if (t.status === "paused" && t.remaining !== undefined) return t.remaining;
  if (t.mode === "timer") {
    if (t.status === "running") return (t.elapsed || 0) + (now() - new Date(S.now)) / 1000;
    return t.elapsed || 0;
  }
  return 0;
}

function renderTimer() {
  const box = $("#timer");
  const t = S.timer;
  if (t.status === "idle") {
    box.replaceChildren(
      button("tonal", "Pomodoro", () => startTimer("pomodoro"), { icon: "play_arrow", title: "Start a pomodoro (P)" }),
      iconButton("timer", "Start a plain timer", () => startTimer("timer")));
    return;
  }
  const item = timerItem();
  const dots = el("span", { class: "dots", "aria-label": `Round ${t.round} of ${t.rounds}` });
  if (t.mode === "pomodoro") for (let i = 1; i <= t.rounds; i++) dots.append(el("i", { class: i <= t.round ? "on" : "" }));
  let heading = t.phase_name;
  if (t.status === "paused") heading += ", paused";
  if (t.status === "waiting") heading = t.next === "focus" ? "Break's over" : "Round done";
  const tile = el("div", { class: "tile" },
    el("div", { class: "what" },
      el("b", {}, heading, t.mode === "pomodoro" ? dots : null),
      el("small", {}, item ? item.title : (t.intent || (t.mode === "pomodoro" ? "No task chosen" : "General")))));
  if (t.status !== "waiting") tile.append(el("span", { class: "clock", id: "clock" }, clock(timerRemaining())));
  if (t.status === "running") tile.append(iconButton("pause", "Pause", () => act("POST", "api/timer/pause")));
  if (t.status === "paused") tile.append(iconButton("play_arrow", "Resume", () => act("POST", "api/timer/resume")));
  if (t.status === "waiting") {
    tile.append(button("filled", t.next === "focus" ? "Start focus" : `Start ${t.next === "long_break" ? "long" : "short"} break`,
      () => act("POST", "api/timer/next")));
  }
  if (t.mode === "pomodoro" && t.status !== "waiting") tile.append(iconButton("skip_next", "Skip to the next phase", () => act("POST", "api/timer/skip")));
  tile.append(iconButton("stop", "Stop", () => act("POST", "api/timer/stop", undefined, "Timer stopped")));
  box.replaceChildren(tile);
}

function tickClock() {
  if (!S) return;
  const c = document.getElementById("clock");
  if (c) {
    const left = timerRemaining();
    c.textContent = clock(left);
    if (S.timer.ends_at && left <= 0) refresh();
  }
  const w = document.getElementById("wall-clock");
  if (w) w.textContent = now().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

async function startTimer(mode, itemId = null) {
  await act("POST", "api/timer/start", { mode, item_id: itemId },
    mode === "pomodoro" ? "Pomodoro started" : "Timer started");
}

function renderUndo() {
  const b = $("#undo");
  if (!S.undo) { b.hidden = true; return; }
  b.hidden = false;
  b.title = `Undo: ${S.undo.label} (Ctrl+Z)`;
  b.setAttribute("aria-label", b.title);
}

function renderToolbar() {
  const box = $("#quick-ctx");
  const both = S.context.context === "both";
  box.hidden = !both;
  if (both) {
    box.replaceChildren(...seg([["home", "Home"], ["work", "Work"]], ui.quickCtx, (c) => {
      ui.quickCtx = c; saved.set("sw.quickCtx", c); renderToolbar(); previewQuick();
    }, "seg-sm").childNodes);
  }
  $("#filters").replaceChildren(...FILTERS.map(([value, text]) => chip(text, {
    pressed: ui.filter === value, onclick: () => { ui.filter = value; render(); },
  })));
  $("#sort").replaceChildren(...seg(SORTS, ui.sort, (v) => {
    ui.sort = v; saved.set("sw.sort", v); render();
  }, "seg-sm").childNodes);
  // Filters and order fold into one button that says what's on; open it to change them
  const active = [ui.filter !== "all" ? FILTERS.find(([v]) => v === ui.filter)[1] : "", ui.sort !== "mine" ? `by ${SORTS.find(([v]) => v === ui.sort)[1].toLowerCase()}` : ""].filter(Boolean);
  const btn = $("#filter-btn");
  document.body.classList.toggle("finding", active.length > 0 || !!ui.search || !!ui.filtersOpen);
  btn.classList.toggle("on", active.length > 0);
  btn.setAttribute("aria-expanded", String(!!ui.filtersOpen));
  btn.replaceChildren(icon("filter_list"), active.length ? active.join(", ") : "Filter and sort", icon(ui.filtersOpen ? "expand_less" : "expand_more"));
  btn.onclick = () => { ui.filtersOpen = !ui.filtersOpen; renderToolbar(); };
  btn.title = active.length ? "Change what's shown and its order" : "Show only some tasks, or change their order";
  const panel = $("#filter-panel");
  panel.hidden = !ui.filtersOpen;
  let reset = panel.querySelector(".fp-reset");
  if (!reset) { reset = el("button", { type: "button", class: "btn text state fp-reset" }, "Show all, my order"); panel.append(reset); }
  reset.hidden = !active.length;
  reset.onclick = () => { ui.filter = "all"; ui.sort = "mine"; saved.set("sw.sort", "mine"); render(); };
  document.documentElement.dataset.sort = ui.sort;
  const showTools = ui.view === "today" || ui.view === "streams" || ui.view === "week";
  $(".toolbar").hidden = !showTools;
  if (!showTools) $("#filter-panel").hidden = true;
}

export { renderSwitch, renderTimer, renderToolbar, renderUndo, startTimer, tickClock, timerItem, timerRemaining };
