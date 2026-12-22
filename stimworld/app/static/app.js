"use strict";
/* Stimworld, Material Design 3.
   One state from the server (GET api/state), redrawn on every change. Open screens hear about
   changes on api/stream. Unsaved edits in the task sheet survive redraws. */

let S = null;                     // the state from the server
let skew = 0;                     // server clock minus ours, ms
const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const ui = {
  openRefs: new Set(),  // someone else's Asana tasks opened up in a task's connections
  view: "today",
  openId: null,
  drafts: {},                     // item id -> {field: value} not yet saved
  quickCtx: store.get("sw.quickCtx", "home"),
  filter: "all",
  search: "",
  showAll: {},
  openCards: new Set(),           // Settings cards you have open
  theme: store.get("sw.theme", "auto"),   // auto (Home Assistant, else the system), light or dark
  sort: store.get("sw.sort", "mine"),     // mine (your order), score, updated or due
  asana: { draft: {}, preview: null, loading: false },
};
const MARKERS = [["focus", "Focus", "target"], ["in_progress", "In progress", "autorenew"], ["waiting", "Waiting", "hourglass_top"],
                 ["watching", "Watching", "visibility"], ["ongoing", "Ongoing", "history"]];
const FILTERS = [["all", "All open"], ["today", "Today"], ["focus", "Focus"], ["in_progress", "In progress"],
                 ["waiting", "Waiting"], ["watching", "Watching"], ["ongoing", "Ongoing"], ["done", "Completed"]];
const IMPORTANCE = [["critical", "Critical"], ["high", "High"], ["normal", "Normal"], ["low", "Low"]];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const TITLES = { today: "Today", week: "Week", streams: "Streams", blueprint: "Blueprint", settings: "Settings", display: "Wall" };
const STREAM_LIMIT = 12;
const SOURCE_NAMES = { gmail: "Gmail", outlook: "Outlook", asana: "Asana" };
const SORTS = [["mine", "My order"], ["score", "Priority"], ["updated", "Updated"], ["due", "Due"]];

/* ================= helpers ================= */

/* An address that's safe to tap: web, email, phone, or one of Stimworld's own paths. Anything else gives null. */
function safeHref(href) {
  const text = String(href ?? "").trim();
  if (!text || /[\u0000-\u001f\u007f]/.test(text)) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(text)) return text;
  if (/^\/(?!\/)/.test(text) || text.startsWith("#") || text.startsWith("./") || text.startsWith("api/")) return text;
  return null;
}

function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "style" && typeof v === "object") { for (const [p, val] of Object.entries(v)) node.style.setProperty(p, val); }
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k === "href" || k === "src") { const safe = safeHref(v); if (safe !== null) node.setAttribute(k, safe); }
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return node;
}
const $ = (sel) => document.querySelector(sel);
// append, replaceChildren and friends skip null, undefined and false, like el() does, so
// `cond ? node : null` can never put the word "null" on screen
for (const proto of [Element.prototype, DocumentFragment.prototype]) {
  for (const name of ["append", "prepend", "replaceChildren", "after", "before"]) {
    const original = proto[name];
    if (typeof original !== "function") continue;
    proto[name] = function (...kids) {
      return original.apply(this, kids.filter((k) => k !== null && k !== undefined && k !== false));
    };
  }
}

function icon(name, cls = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 -960 960 960");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", `ic ${cls}`.trim());
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", (window.SW_ICONS || {})[name] || "");
  svg.append(path);
  return svg;
}
function iconButton(name, label, onclick, cls = "") {
  return el("button", { type: "button", class: `icon-btn state ${cls}`, title: label, "aria-label": label, onclick }, icon(name));
}
function button(kind, text, onclick, opts = {}) {
  return el("button", { type: opts.submit ? "submit" : "button", class: `btn ${kind} state ${opts.cls || ""}`,
    onclick, disabled: opts.disabled, id: opts.id, title: opts.title }, opts.icon ? icon(opts.icon) : null, text);
}
function chip(text, opts = {}) {
  return el("button", { type: "button", class: "chip state", "aria-pressed": opts.pressed === undefined ? null : String(!!opts.pressed),
    onclick: opts.onclick, disabled: opts.disabled, "data-m": opts.marker, title: opts.title },
  opts.pressed && !opts.dot ? icon("check") : opts.icon ? icon(opts.icon) : null,
  opts.dot ? el("span", { class: "dot", style: { background: opts.dot } }) : null, text,
  opts.trail || null);
}
function smallChip(text, colour) {
  return el("span", { class: "chip sm" }, colour ? el("span", { class: "dot", style: { background: colour } }) : null, text);
}
function seg(options, current, onpick, cls = "") {
  return el("div", { class: `seg ${cls}`, role: "group" }, options.map(([value, text]) => el("button", {
    type: "button", class: "state", "aria-pressed": String(current === value), onclick: () => onpick(value),
  }, current === value ? icon("check") : null, text)));
}
function outlined(labelText, control, cls = "") {
  const id = `f${Math.random().toString(36).slice(2, 8)}`;
  control.id = id;
  const wrap = el("div", { class: `field outlined ${cls}` }, control, el("label", { for: id }, labelText));
  if (control.tagName === "SELECT") wrap.append(el("span", { class: "arrow" }, icon("keyboard_arrow_down")));
  return wrap;
}
function select(opts, current, onchange, blank) {
  const s = el("select", { onchange: (e) => onchange(e.target.value) });
  if (blank) s.append(el("option", { value: "" }, blank));
  const seen = new Set();
  for (const o of opts) {
    const [v, text] = Array.isArray(o) ? o : typeof o === "string" ? [o, o] : [o.entity_id, `${o.name} (${o.entity_id})`];
    seen.add(v);
    s.append(el("option", { value: v, selected: v === current }, text));
  }
  if (current && !seen.has(current)) s.append(el("option", { value: current, selected: true }, current));
  return s;
}
function switchRow(text, checked, onchange) {
  return el("label", { class: "row-line" }, el("span", {}, text),
    el("span", { class: "m3-switch" },
      el("input", { type: "checkbox", role: "switch", checked, onchange: (e) => onchange(e.target.checked) }),
      el("span", { class: "track" }), el("span", { class: "handle" })));
}

async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) {
    const err = new Error((data && data.detail) || `Something went wrong (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

/* Run a change, take the fresh state it returns, report errors in the snackbar. */
async function act(method, path, body, ok) {
  try {
    const data = await api(method, path, body);
    if (data && data.items) setState(data);
    if (ok) {
      const msg = typeof ok === "function" ? ok(data) : ok;
      toast(msg, { undo: !!(data && data.undo) && /^(Completed|Archived|Deleted)/.test(msg) });
    }
    return data;
  } catch (err) {
    toast(err.message, { error: true });
    err.shown = true;  // already in the snackbar
    throw err;
  }
}
// A failed change has already said why in the snackbar; don't report it again as an uncaught error.
window.addEventListener("unhandledrejection", (e) => { if (e.reason && e.reason.shown) e.preventDefault(); });

let toastTimer = null;
function toast(text, opts = {}) {
  if (!text) return;
  const t = $("#toast");
  t.replaceChildren(el("span", {}, text));
  if (opts.undo) t.append(button("text", "Undo", () => { t.className = "snackbar"; act("POST", "api/undo"); }));
  if (opts.action) t.append(button("text", opts.action[0], () => { t.className = "snackbar"; opts.action[1](); }));
  t.className = `snackbar show${opts.error ? " error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = `snackbar${opts.error ? " error" : ""}`; }, opts.error ? 7000 : opts.undo || opts.action ? 8000 : 3000);
}

function now() { return new Date(Date.now() + skew); }
function todayIso() { return S ? S.today : new Date().toISOString().slice(0, 10); }
function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
function dayName(iso) {
  if (!iso) return "";
  const t = todayIso();
  if (iso === t) return "Today";
  if (iso === addDays(t, 1)) return "Tomorrow";
  if (iso === addDays(t, -1)) return "Yesterday";
  const d = new Date(`${iso}T12:00:00`);
  const within = Math.abs((d - new Date(`${t}T12:00:00`)) / 864e5) < 6;
  return d.toLocaleDateString(undefined, within ? { weekday: "long" } : { weekday: "short", day: "numeric", month: "short" });
}
function clock(seconds) {
  seconds = Math.max(0, Math.round(seconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}
function duration(seconds) {
  if (!seconds || seconds < 60) return "";
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`.trim();
}
function streamById(id) { return S.streams.find((s) => s.id === id); }
function label(ctx) { return { home: "Home", work: "Work", both: "Both" }[ctx] || ctx; }

/* ================= theme: light, dark, or follow Home Assistant ================= */

function haIsDark() {
  try {
    if (window.parent === window) return null;
    const ha = window.parent.document.querySelector("home-assistant");
    const hass = ha && ha.hass;
    if (hass && hass.themes && typeof hass.themes.darkMode === "boolean") return hass.themes.darkMode;
    const bg = window.parent.getComputedStyle(window.parent.document.documentElement).getPropertyValue("--primary-background-color").trim();
    if (!bg) return null;
    const probe = el("span", { style: { color: bg, display: "none" } });
    document.body.append(probe);
    const [r, g, b] = (getComputedStyle(probe).color.match(/[\d.]+/g) || [255, 255, 255]).map(Number);
    probe.remove();
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.45;
  } catch { return null; }
}
function applyTheme() {
  let dark;
  if (ui.theme === "dark") dark = true;
  else if (ui.theme === "light") dark = false;
  else {
    const ha = haIsDark();
    dark = ha !== null ? ha : window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const b = $("#theme");
  b.replaceChildren(icon(dark ? "light_mode" : "dark_mode"));
  b.title = dark ? "Use light theme" : "Use dark theme";
  b.setAttribute("aria-label", b.title);
}
function setTheme(choice) {
  ui.theme = choice;
  store.set("sw.theme", choice);
  applyTheme();
  if (ui.view === "settings") render();
}

/* ================= state ================= */

function setState(data) {
  const fresh = { ...data };
  delete fresh.item; delete fresh.message;
  S = fresh;
  skew = new Date(S.now).getTime() - Date.now();
  if (data.message) toast(data.message);
  render();
}

let refreshing = null;
async function refresh() {
  if (refreshing) return refreshing;
  refreshing = api("GET", "api/state").then(setState).catch(() => {}).finally(() => { refreshing = null; });
  return refreshing;
}

function listen() {
  let poll = null;
  try {
    const es = new EventSource("api/stream");
    let timer = null;
    es.addEventListener("change", () => { clearTimeout(timer); timer = setTimeout(refresh, 120); });
    es.addEventListener("hello", () => { if (poll) { clearInterval(poll); poll = null; } });
    es.onerror = () => { if (!poll) poll = setInterval(refresh, 15000); };
  } catch {
    poll = setInterval(refresh, 15000);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
}

/* ================= which items to show ================= */

function inContext(item) {
  const ctx = S.context.context;
  if (ctx === "both" || !item.contexts.length) return true;
  return item.contexts.includes(ctx);
}
function matchesFilter(item) {
  const f = ui.filter;
  if (f === "done") return item.status === "done";
  // today's finished work stays in view, greyed, so the day's progress shows
  if (item.status === "done") return (f === "all" || f === "today") && item.completed_at >= `${todayIso()}T00:00`;
  if (f === "all") return true;
  if (f === "today") return item.today;
  return !!item[f];
}
function matchesSearch(item) {
  const q = ui.search.trim().toLowerCase();
  return !q || item.title.toLowerCase().includes(q) || (item.description || "").toLowerCase().includes(q);
}
function visibleItems() {
  const items = S.items.filter((i) => inContext(i) && matchesFilter(i) && matchesSearch(i));
  return ui.sort === "mine" ? items : sortItems(items, ui.sort);
}
/* Other orders than yours: by priority (your Asana fields' order), most recently updated, or due date. Ties keep your order. */
function sortItems(items, how) {
  const pos = new Map(items.map((it, n) => [it.id, n]));
  const key = {
    score: (i) => (i.source_rank ?? -Infinity),  // Asana's order from your fields
    updated: (i) => new Date(i.source_updated_at || i.updated_at || 0).getTime(),
    due: (i) => -(new Date(i.due || i.planned_day || "9999-12-31").getTime()),
  }[how];
  return [...items].sort((a, b) => (key(b) - key(a)) || (pos.get(a.id) - pos.get(b.id)));
}
function ago(iso) {
  if (!iso) return "";
  const mins = Math.round((now() - new Date(iso)) / 60000);
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d} d ago` : new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" });
}
/* "Untouched 3 weeks": for a task nobody has changed in two weeks or more, else nothing. */
function untouched(iso) {
  if (!iso) return null;
  const days = (now() - new Date(iso)) / 86400000;
  if (days < 14) return null;
  if (days < 60) return `Untouched ${Math.floor(days / 7)} weeks`;
  return `Untouched ${Math.floor(days / 30)} months`;
}
function rail(item) {
  if (item.status !== "open") return "";
  if (item.waiting) return "waiting";
  if (item.in_progress) return "in_progress";
  if (item.focus) return "focus";
  if (item.today) return "today";
  if (item.ongoing) return "ongoing";
  return "";
}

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
      ui.quickCtx = c; store.set("sw.quickCtx", c); renderToolbar(); previewQuick();
    }, "seg-sm").childNodes);
  }
  $("#filters").replaceChildren(...FILTERS.map(([value, text]) => chip(text, {
    pressed: ui.filter === value, onclick: () => { ui.filter = value; render(); },
  })));
  $("#sort").replaceChildren(...seg(SORTS, ui.sort, (v) => {
    ui.sort = v; store.set("sw.sort", v); render();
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
  reset.onclick = () => { ui.filter = "all"; ui.sort = "mine"; store.set("sw.sort", "mine"); render(); };
  document.documentElement.dataset.sort = ui.sort;
  const showTools = ui.view === "today" || ui.view === "streams" || ui.view === "week";
  $(".toolbar").hidden = !showTools;
  if (!showTools) $("#filter-panel").hidden = true;
}

/* ================= list items ================= */

/* The local day something is due: a UTC time (Asana's due_at) can fall on tomorrow here. */
function dueDay(due) {
  if (!due) return null;
  if (due.length <= 10) return due;
  const t = new Date(due);
  return Number.isNaN(t.getTime()) ? due.slice(0, 10) : t.toLocaleDateString("en-CA");
}
/* "Today 8am" for a due time (a dose from Wellbeing), "Friday" for a due day. */
function dueText(due) {
  const day = dayName(dueDay(due));
  if (due.length <= 10 || /T00:00(:00)?/.test(due)) return day;
  const t = new Date(due);
  if (Number.isNaN(t.getTime())) return day;
  return `${day} ${t.toLocaleTimeString([], { hour: "numeric", minute: t.getMinutes() ? "2-digit" : undefined }).replace(/\s/g, "").toLowerCase()}`;
}
function itemMeta(item, opts = {}) {
  const bits = [];
  if (item.importance === "critical") bits.push(el("span", { class: "crit" }, "Critical"));
  if (item.importance === "high") bits.push(el("span", { class: "high" }, "High"));
  if (item.carried) bits.push(el("span", { class: "carried" }, `Carried over ×${item.carried}`));
  else if (item.planned_day && item.status === "open" && item.planned_day !== todayIso() && !opts.noDay) bits.push(el("span", {}, `${dayName(item.planned_day)}${item.planned_time ? ` ${timeLabel(minOf(item.planned_time))}` : ""}`));
  if (item.planned_time && item.planned_day === todayIso() && item.status === "open") bits.push(el("span", { class: "at" }, `${timeLabel(minOf(item.planned_time))}, ${mins(estimateOf(item).m)}`));
  if (item.overdue) bits.push(el("span", { class: "overdue" }, `Due ${dueText(item.due)}`));
  else if (item.due && item.status === "open") bits.push(el("span", {}, `Due ${dueText(item.due)}`));
  if (item.waiting && !(item.connections || []).some((c) => c.kind === "depends_on" && c.status === "open")) bits.push(el("span", {}, "Waiting"));
  if (item.ongoing) bits.push(el("span", {}, "Ongoing"));
  if (item.thing_id && ui.view !== "blueprint" && whereLabel(item)) bits.push(el("span", { class: "where", title: thingPath(item.thing_id).join(" › ") }, icon("location_on"), whereLabel(item)));
  if (ui.view !== "streams" || item.streams.length > 1) {
    for (const sid of item.streams) {
      const s = streamById(sid);
      if (s) bits.push(el("span", { class: "strm" }, el("span", { class: "dot", style: { background: s.color } }), s.name));
    }
  }
  if (duration(item.seconds)) bits.push(el("span", { title: "Time logged" }, duration(item.seconds)));
  if (item.source === "ha_todo") bits.push(el("span", { title: item.todo_entity }, item.syncing ? "Sending to list…" : item.link_app ? `From ${item.link_app}` : "On HA list"));
  if (item.source === "asana") {
    if (item.source_score !== null && item.source_score !== undefined) bits.unshift(el("span", { class: "score", title: item.source_score_field || "Score in Asana" }, `${Number(item.source_score).toLocaleString()}`));
    if (item.source_status) bits.push(el("span", { class: "st", title: "Status in Asana" }, item.source_status));
    for (const [name, value] of Object.entries(item.source_fields || {})) bits.push(el("span", { title: name }, `${name} ${value}`));
    const quiet = untouched(item.source_updated_at);  // only worth saying when it's been a while
    if (quiet) bits.push(el("span", { class: "quiet", title: `Last changed in Asana ${ago(item.source_updated_at)}` }, quiet));
  }
  if (item.kind === "email") {
    bits.unshift(el("span", { class: "from", title: item.email_received ? `Received ${new Date(item.email_received).toLocaleString()}` : "" },
      icon(item.source === "gmail" ? "star_fill" : "flag_fill"), item.email_from ? `From ${item.email_from}` : SOURCE_NAMES[item.source]));
    if (item.syncing) bits.push(el("span", {}, `Updating ${SOURCE_NAMES[item.source]}…`));
  }
  const hint = connectionHint(item);
  if (hint) bits.push(hint);
  return bits.length ? el("div", { class: "meta" }, bits) : null;
}

/* Where a task came from, as a link you can open straight from the list. */
const SOURCE_LINK = { asana: "Asana", gmail: "Gmail", outlook: "Outlook", ha_todo: "Home Assistant" };
function originalLink(item) {
  if (item.link && item.link_app && item.link.startsWith("/")) {
    // an app in Home Assistant (Wellbeing, say): open it in the same window, Stimworld runs inside Home Assistant
    return { href: item.link, label: `Open in ${item.link_app}`, icon: "open_in_new", target: "_top" };
  }
  if (item.link && /^https?:\/\//i.test(item.link)) {
    return { href: item.link, label: SOURCE_LINK[item.source] ? `Open in ${SOURCE_LINK[item.source]}` : "Open the link", icon: "open_in_new", target: "_blank" };
  }
  if (item.source === "ha_todo" && item.todo_entity) {
    // Home Assistant's To-do page for the list it's on, in the same window (Stimworld runs inside Home Assistant)
    return { href: `/todo?entity_id=${encodeURIComponent(item.todo_entity)}`, label: "Open the list in Home Assistant", icon: "open_in_new", target: "_top" };
  }
  return null;
}
function originButton(item) {
  const o = originalLink(item);
  if (!o) return null;
  return el("a", { class: "icon-btn state origin", href: o.href, target: o.target, rel: "noopener", title: o.label, "aria-label": `${o.label}: ${item.title}`,
    onclick: (e) => e.stopPropagation() }, icon(o.icon));
}

function row(item, opts = {}) {
  const timing = S.timer.status !== "idle" && S.timer.item_id === item.id;
  const li = el("li", {
    class: `item state${item.status === "done" ? " done" : ""}${ui.openId === item.id ? " selected" : ""}${timing ? " timing" : ""}`,
    "data-id": item.id, "data-rail": rail(item), tabindex: "0",
    onclick: (e) => {
      if (e.target.closest("button, a, .handle") || li.dataset.dragged) return;
      if ((e.ctrlKey || e.metaKey) && safeHref(item.link)) { window.open(safeHref(item.link), "_blank", "noopener"); return; }
      openPanel(item.id);
    },
    onkeydown: (e) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === "Enter") openPanel(item.id);
      if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); nudge(item, e.key === "ArrowUp" ? -1 : 1, e.currentTarget); }
    },
  },
  el("span", { class: "rail-bar" }),
  el("button", {
    type: "button", class: "check state", "aria-label": item.status === "done" ? `Restore ${item.title}` : `Complete ${item.title}`,
    onclick: () => item.status === "done"
      ? act("POST", `api/items/${item.id}/reopen`, undefined, `Restored ${item.title}`)
      : completeItem(item),
  }, icon("radio_button_unchecked", "off"), icon("check_circle_fill", "on")),
  el("div", { class: "body" }, el("div", { class: "headline" }, item.title), itemMeta(item, opts)),
  el("span", { class: "acts" },
    opts.addToday
      ? iconButton("playlist_add", `Add ${item.title} to today`,
        () => act("PATCH", `api/items/${item.id}`, { planned_day: todayIso() }, `Added ${item.title} to today`), "add-today")
      : null,
    originButton(item),
    item.link_app && item.status === "open"
      ? iconButton("close", `Close ${item.title}${item.link_app === "Wellbeing" ? " (Wellbeing counts a dose as skipped)" : ""}`,
        () => act("POST", `api/items/${item.id}/delete`, undefined, `Closed ${item.title}`), "close-app")
      : null,
    item.status === "open" && !opts.noTimer
      ? iconButton(timing ? "pause" : "play_arrow", timing ? "Pause the timer" : "Start a pomodoro on this",
        () => timing ? act("POST", "api/timer/pause") : startTimer("pomodoro", item.id), "go")
      : null),
  item.status === "open"
    ? el("span", { class: "handle", title: "Drag to reorder (or Alt + ↑ ↓)", "aria-hidden": "true" }, icon("drag_indicator"))
    : el("span"));
  li.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" && !e.target.closest(".handle")) touchRow(e, li, item);
    else if (item.status === "open") dragStart(e, li, item);
  });
  return li;
}

/* Drag to reorder, with a mouse, a pen or a finger, in every list of tasks.
   Mouse: drag the task itself or its handle. Touch: drag the handle, so the list still scrolls.
   The task lifts and follows the pointer; a gap shows where it will land. Dropping it in another
   list changes the task to match that list (see dropInto). */
let drag = null;
const DRAG_START_PX = { handle: 3, row: 6 };

function dragStart(e, li, item) {
  if (drag || e.button !== 0) return;
  if (ui.sort !== "mine") {
    if (e.target.closest(".handle")) toast("Choose My order to drag tasks into your own order");
    return;
  }
  const onHandle = !!e.target.closest(".handle");
  if (!onHandle && (e.pointerType !== "mouse" || e.target.closest("button, a, input, textarea, select"))) return;
  if (onHandle) e.preventDefault();  // no text selection or scrolling from the handle
  drag = { li, item, pointer: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY,
           active: false, threshold: onHandle ? DRAG_START_PX.handle : DRAG_START_PX.row };
  window.addEventListener("pointermove", dragMove);
  window.addEventListener("pointerup", dragEnd);
  window.addEventListener("pointercancel", dragCancel);
  window.addEventListener("keydown", dragKey, true);
}

function zoneOf(node) {
  const z = node && node.closest("[data-zone]");
  return z ? { el: z, name: z.dataset.zone, list: z.querySelector("ul.list") } : null;
}

function dragActivate() {
  const d = drag;
  const box = d.li.getBoundingClientRect();
  d.active = true;
  ui.dragging = true;
  d.home = zoneOf(d.li);
  d.dx = d.x - box.left;
  d.dy = d.y - box.top;
  d.gap = el("li", { class: "drop-gap", "aria-hidden": "true", style: { height: `${box.height}px` } });
  d.li.before(d.gap);
  Object.assign(d.li.style, { position: "fixed", left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, margin: "0" });
  d.li.classList.add("dragging");  // fixed-position, so it floats free of its list but keeps its looks
  document.body.classList.add("is-dragging");
  d.zone = d.home;
  d.raf = requestAnimationFrame(dragScroll);
}

function dragMove(e) {
  const d = drag;
  if (!d || e.pointerId !== d.pointer) return;
  d.lastX = e.clientX;
  d.lastY = e.clientY;
  if (!d.active) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < d.threshold) return;
    dragActivate();
  }
  e.preventDefault();
  dragLayout();
}

/* The task follows the pointer; the gap moves to the list and place under it. */
function dragLayout() {
  const d = drag;
  d.li.style.left = `${d.lastX - d.dx}px`;
  d.li.style.top = `${d.lastY - d.dy}px`;
  if (connectHover()) return;
  const under = zoneOf(document.elementFromPoint(d.lastX, d.lastY));
  if (under && under.list) d.zone = under;
  const list = d.zone && d.zone.list;
  if (!list) return;
  if (d.zone.name === "done") {  // completing: order doesn't matter, go to the top
    if (list.firstChild !== d.gap) list.prepend(d.gap);
    return;
  }
  const rows = [...list.children].filter((r) => r.classList.contains("item") && !r.classList.contains("done") && r !== d.li);
  // over the middle of a task in the same list: leave the gap be, so the task stays put to hold over and connect
  if (list === d.gap.parentElement && rows.some((r) => inMiddle(r, d.lastY))) return;
  let before = null;
  for (const r of rows) {
    const b = r.getBoundingClientRect();
    if (d.lastY < b.top + b.height / 2) { before = r; break; }
  }
  if (before) { if (d.gap.nextSibling !== before) before.before(d.gap); }
  else {
    const firstDone = [...list.children].find((r) => r.classList.contains("done"));
    if (firstDone) { if (d.gap.nextSibling !== firstDone) firstDone.before(d.gap); }
    else if (list.lastChild !== d.gap) list.append(d.gap);
  }
}

/* Hold a dragged task still over another task to connect them instead of moving it. */
const CONNECT_HOLD_MS = 700;
function inMiddle(r, y) {
  const b = r.getBoundingClientRect();
  return y > b.top + b.height * 0.3 && y < b.bottom - b.height * 0.3;
}
function connectHover() {
  const d = drag;
  const moved = Math.hypot(d.lastX - (d.holdX ?? -1e4), d.lastY - (d.holdY ?? -1e4));
  if (d.connect) {
    if (moved < 16) return true;
    connectClear(d);
  } else if (moved < 8) return false;
  clearTimeout(d.holdTimer);
  d.holdX = d.lastX;
  d.holdY = d.lastY;
  d.holdTimer = setTimeout(() => {
    if (drag !== d || !d.active) return;
    const hit = document.elementFromPoint(d.lastX, d.lastY);
    const r = hit && hit.closest(".item[data-id]");
    if (!r || r === d.li || !inMiddle(r, d.lastY) || !S.items.some((i) => i.id === Number(r.dataset.id))) return;
    d.connect = r;
    r.classList.add("connect-target");
    d.li.classList.add("connecting");
  }, CONNECT_HOLD_MS);
  return false;
}
function connectClear(d) {
  clearTimeout(d.holdTimer);
  if (d.connect) d.connect.classList.remove("connect-target");
  d.li.classList.remove("connecting");
  d.connect = null;
}

/* Scroll the page when dragging near the top or bottom edge. */
function dragScroll() {
  const d = drag;
  if (!d || !d.active) return;
  const edge = 90;
  const top = 120;  // under the app bar
  let v = 0;
  if (d.lastY < top) v = -Math.ceil((top - d.lastY) / 6);
  if (d.lastY > window.innerHeight - edge) v = Math.ceil((d.lastY - (window.innerHeight - edge)) / 6);
  if (v) { window.scrollBy(0, v); dragLayout(); }
  // the week board scrolls sideways on narrower screens: follow the pointer to its edges
  const board = document.querySelector(".week-board");
  if (board && board.scrollWidth > board.clientWidth) {
    const b = board.getBoundingClientRect();
    let h = 0;
    if (d.lastY > b.top && d.lastY < b.bottom) {
      if (d.lastX < b.left + 60) h = -Math.ceil((b.left + 60 - d.lastX) / 4);
      if (d.lastX > b.right - 60) h = Math.ceil((d.lastX - (b.right - 60)) / 4);
    }
    if (h) { board.scrollLeft += h; dragLayout(); }
  }
  d.raf = requestAnimationFrame(dragScroll);
}

function dragCleanup(keep) {
  const d = drag;
  window.removeEventListener("pointermove", dragMove);
  window.removeEventListener("pointerup", dragEnd);
  window.removeEventListener("pointercancel", dragCancel);
  window.removeEventListener("keydown", dragKey, true);
  drag = null;
  if (!d || !d.active) return d;
  connectClear(d);
  cancelAnimationFrame(d.raf);
  d.li.removeAttribute("style");
  d.li.classList.remove("dragging");
  document.body.classList.remove("is-dragging");
  if (keep) d.gap.replaceWith(d.li);  // where it was dropped
  else d.gap.remove();                // it never left its place
  d.li.dataset.dragged = "1";  // the click that ends a drag doesn't open the task
  setTimeout(() => { delete d.li.dataset.dragged; }, 0);
  ui.dragging = false;
  return d;
}

function dragEnd(e) {
  if (!drag || e.pointerId !== drag.pointer) return;
  const d = drag;
  if (!d.active) { dragCleanup(); return; }
  if (d.connect) {
    const other = S.items.find((i) => i.id === Number(d.connect.dataset.id));
    dragCleanup(false);
    if (other) openConnectChoice(d.item, other);
    else if (ui.renderPending) render();
    return;
  }
  const zone = d.zone;
  const rows = zone && zone.list ? [...zone.list.children].filter((r) => r === d.gap
    || (r.classList.contains("item") && !r.classList.contains("done") && r !== d.li)) : [];
  const at = rows.indexOf(d.gap);
  const prev = at > 0 ? rows[at - 1] : null;
  const next = at >= 0 && at < rows.length - 1 ? rows[at + 1] : null;
  const sameList = zone && d.home && zone.el === d.home.el;
  const unmoved = sameList && (d.gap.nextSibling === d.li || d.li.nextSibling === d.gap);
  dragCleanup(true);
  if (unmoved) { if (ui.renderPending) render(); return; }
  if (!zone) { if (ui.renderPending) render(); return; }
  dropInto(d.item, d.home ? d.home.name : null, zone.name, prev ? Number(prev.dataset.id) : null, next ? Number(next.dataset.id) : null, sameList)
    .catch(() => render());
}

/* What a drop means: where it lands in the shared order, and what changes about the task.
   Today: Focus focuses it, Today plans it for today, Done completes it, Coming up plans it for the
   day of the task it lands next to. Streams: moves it from the stream it came from to this one. */
async function dropInto(item, from, to, prevId, nextId, sameList) {
  const order = prevId !== null ? { item_id: item.id, after_id: prevId }
    : nextId !== null ? { item_id: item.id, before_id: nextId } : null;
  if (sameList || to === "wall" || to === "carried") {
    if (order) await act("POST", "api/order", order);
    else if (ui.renderPending) render();
    return;
  }
  if (to === "done") {
    await act("POST", `api/items/${item.id}/complete`, undefined, `Completed ${item.title}`);
    return;
  }
  let message = null;
  if (to === "focus") {
    await act("POST", `api/items/${item.id}/markers`, { focus: true });
    message = `${item.title} is a focus task today`;
  } else if (to === "today") {
    if (item.focus) await act("POST", `api/items/${item.id}/markers`, { focus: false });
    if (item.planned_day !== todayIso()) await act("PATCH", `api/items/${item.id}`, { planned_day: todayIso() });
    message = `Planned ${item.title} for today`;
  } else if (to === "upcoming") {
    const near = S.items.find((i) => i.id === prevId) || S.items.find((i) => i.id === nextId);
    const day = near && near.planned_day > todayIso() ? near.planned_day : addDays(todayIso(), 1);
    if (item.focus) await act("POST", `api/items/${item.id}/markers`, { focus: false });
    await act("PATCH", `api/items/${item.id}`, { planned_day: day });
    message = `Planned ${item.title} for ${dayName(day).toLowerCase() === "tomorrow" ? "tomorrow" : dayName(day)}`;
  } else if (to.startsWith("day:")) {
    const day = to.slice(4);
    if (item.focus && day !== todayIso()) await act("POST", `api/items/${item.id}/markers`, { focus: false });
    await act("PATCH", `api/items/${item.id}`, { planned_day: day });
    message = `Planned ${item.title} for ${day === todayIso() ? "today" : dayName(day) === "Tomorrow" ? "tomorrow" : new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}`;
  } else if (to.startsWith("week:")) {
    if (item.focus) await act("POST", `api/items/${item.id}/markers`, { focus: false });
    await act("PATCH", `api/items/${item.id}`, { planned_day: null, planned_week: to.slice(5) });
    message = `Planned ${item.title} for ${to.slice(5) === mondayOf(todayIso()) ? "this week" : `the week of ${shortDate(to.slice(5))}`}`;
  } else if (to === "unplanned") {
    if (item.focus) await act("POST", `api/items/${item.id}/markers`, { focus: false });
    await act("PATCH", `api/items/${item.id}`, { planned_day: null, planned_week: null });
    message = `${item.title} isn't planned now`;
  } else if (to.startsWith("stream:")) {
    const target = Number(to.slice(7));
    const source = from && from.startsWith("stream:") ? Number(from.slice(7)) : null;
    const streams = [...new Set([...item.streams.filter((x) => x !== source), target])];
    const primary = item.primary_stream_id === source || !streams.includes(item.primary_stream_id) ? target : item.primary_stream_id;
    await act("PATCH", `api/items/${item.id}`, { streams, primary_stream: primary });
    const t = streamById(target);
    message = `Moved ${item.title} to ${t ? t.name : "that stream"}`;
  }
  if (order) await act("POST", "api/order", order);
  toast(message);
}

function dragCancel() {
  if (dragCleanup(false) && ui.renderPending) render();
}

function dragKey(e) {
  if (e.key === "Escape" && drag) { e.preventDefault(); e.stopPropagation(); dragCancel(); }
}

function nudge(item, dir, li) {
  const rows = [...li.parentElement.querySelectorAll(".item")].filter((r) => !r.classList.contains("done"));
  const target = rows[rows.indexOf(li) + dir];
  if (!target) return;
  const body = dir < 0 ? { item_id: item.id, before_id: Number(target.dataset.id) } : { item_id: item.id, after_id: Number(target.dataset.id) };
  act("POST", "api/order", body).then(() => {
    const again = document.querySelector(`.item[data-id="${item.id}"]`);
    if (again) again.focus();
  });
}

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

/* ----- Week: plan the week by dragging tasks onto days, with each day's calendar beside them ----- */

const UNPLANNED_LIMIT = 15;
function mondayOf(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return addDays(iso, -((d.getDay() + 6) % 7));
}
function weekLabel(monday) {
  const sun = addDays(monday, 6);
  const f = (iso, opts) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, opts);
  const thisWeek = mondayOf(todayIso());
  const name = monday === thisWeek ? "This week" : monday === addDays(thisWeek, 7) ? "Next week" : monday === addDays(thisWeek, -7) ? "Last week" : "";
  return [name, `${f(monday, { day: "numeric", month: "short" })} to ${f(sun, { day: "numeric", month: "short" })}`];
}
/* Which day a task sits on in the week: the day it's planned for, or (not planned) the day it's due. */
function weekDayOf(item) {
  if (item.planned_day && item.planned_day < todayIso()) return todayIso();  // planned earlier, still open: it's today's now
  if (item.planned_day) return item.planned_day;
  if (!item.planned_week && item.due) return dueDay(item.due);
  return null;
}

/* Work days only, or the whole week: remembered for each of Home, Work and Both. Work starts on work days. */
function weekShowsWorkDays() {
  const ctx = S.context.context;
  let v = null;
  try { v = localStorage.getItem(`sw.weekdays.${ctx}`); } catch { /* no storage */ }
  return v ? v === "work" : ctx === "work";
}
function setWeekShows(v) {
  try { localStorage.setItem(`sw.weekdays.${S.context.context}`, v); } catch { /* no storage */ }
  render();
}
function isWorkDay(day) {
  const wd = (new Date(`${day}T12:00:00`).getDay() + 6) % 7;  // Monday 0, like Home Assistant's settings
  return (S.settings.working_days || [0, 1, 2, 3, 4]).includes(wd);
}
function openDay(day) { location.hash = `#/week/${day}`; }

const EVENTS_SHOWN = 3;  // per day on the board; the rest are a click away

function weekData(monday) {
  const days = [...Array(7)].map((_, n) => addDays(monday, n));
  const sunday = days[6];
  const items = visibleItems().filter((i) => i.status === "open");
  return {
    days, sunday,
    onDay: (day) => items.filter((i) => weekDayOf(i) === day),
    anyDay: items.filter((i) => !i.planned_day && i.planned_week === monday),
    // not planned: no day, no week, and not due this week (those sit on their due day)
    notPlanned: items.filter((i) => !i.planned_day && !i.planned_week && !(weekDayOf(i) >= monday && weekDayOf(i) <= sunday)),
  };
}

function laneAnyDay(monday, tasks, opts = {}) {
  return el("section", { class: `wk-day anyday${opts.wide ? " wide" : ""}`, "data-zone": `week:${monday}`, "aria-label": "Any day this week" },
    el("header", {}, el("span", { class: "dow" }, "Any day this week"), el("span", { class: "count" }, tasks.length ? `${tasks.length}` : "")),
    el("ul", { class: "list" }, tasks.map((i) => row(i, { noTimer: !opts.wide }))),
    tasks.length ? null : el("p", { class: "empty drop-hint" }, "For this week, not a set day"));
}

function laneNotPlanned(tasks) {
  const all = ui.showAll.unplanned;
  const shown = all ? tasks : tasks.slice(0, UNPLANNED_LIMIT);
  return el("section", { class: "unplanned", "data-zone": "unplanned" },
    el("h3", { class: "section-title" }, `Not planned yet${tasks.length ? ` (${tasks.length})` : ""}`),
    el("ul", { class: "list" }, shown.map((i) => row(i))),
    tasks.length ? null : el("p", { class: "empty drop-hint" }, "Everything open is planned. Drag a task here to unplan it."),
    tasks.length > UNPLANNED_LIMIT ? button("text", all ? "Show fewer" : `Show ${tasks.length - UNPLANNED_LIMIT} more`, () => { ui.showAll.unplanned = !all; render(); }) : null);
}

function addOnDay(day) {
  if (ui.addingDay !== day) return button("text", "Add", () => { ui.addingDay = day; render(); }, { icon: "add", cls: "wk-add" });
  const input = el("input", { class: "wk-add-input", placeholder: "Task, then Enter", "aria-label": `Add a task on ${dayName(day)}`,
    onkeydown: async (e) => {
      if (e.key === "Escape") { e.stopPropagation(); ui.addingDay = null; render(); }
      if (e.key !== "Enter" || !input.value.trim()) return;
      const text = input.value.trim();
      input.disabled = true;
      try { const data = await act("POST", "api/quick-add", { text, context: quickContext(), planned_day: day }); toast(`Added ${data.item.title} on ${dayName(day)}`); }
      finally { ui.addingDay = day; render(); setTimeout(() => { const again = $(".wk-add-input"); if (again) again.focus(); }, 0); }
    }, onblur: () => { setTimeout(() => { if (ui.addingDay === day && !(document.activeElement || {}).classList?.contains("wk-add-input")) { ui.addingDay = null; render(); } }, 150); } });
  setTimeout(() => input.focus(), 0);
  return input;
}

function viewWeek() {
  if (ui.weekDay) return viewDay(ui.weekDay);
  const monday = ui.weekStart || mondayOf(todayIso());
  const { days, sunday, onDay, anyDay, notPlanned } = weekData(monday);
  const workOnly = weekShowsWorkDays();
  const shownDays = workOnly ? days.filter(isWorkDay) : days;
  const hidden = days.filter((d) => !shownDays.includes(d));
  const hiddenTasks = hidden.reduce((n, d) => n + onDay(d).length, 0);
  const [name, range] = weekLabel(monday);
  const ctx = S.context.context;
  const st = S.settings;
  const workMins = (() => { const [a, b] = [st.work_start, st.work_end].map((t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; }); return Math.max(b - a, 60); })();

  const head = el("div", { class: "week-head" },
    el("div", { class: "week-title" }, el("h2", {}, name || range), name ? el("span", { class: "sub" }, range) : null),
    el("div", { class: "week-nav" },
      seg([["work", "Work days"], ["all", "All week"]], workOnly ? "work" : "all", setWeekShows, "seg-sm"),
      iconButton("chevron_right", "Previous week", () => { ui.weekStart = addDays(monday, -7); render(); }, "flip"),
      monday !== mondayOf(todayIso()) ? button("text", "This week", () => { ui.weekStart = null; render(); }) : null,
      iconButton("chevron_right", "Next week", () => { ui.weekStart = addDays(monday, 7); render(); })));

  // events lasting days (Comms blackout, leave) show once for the week, not in every column
  const covered = days.some(calendarCovers);
  const seen = new Set();
  const longOnes = [];
  for (const day of shownDays) for (const e of eventsOn(day)) if (e.all_day && e.days > 1 && !seen.has(e.id)) { seen.add(e.id); longOnes.push(e); }
  const strip = longOnes.length ? el("div", { class: "allday week-strip" }, el("span", { class: "muted" }, "This week"),
    longOnes.map((e) => el("span", { class: `chip sm ev-${e.context}`, title: `${label(e.context)}: ${shortDate(e.start)} to ${shortDate(e.end)}` },
      el("span", { class: "dot" }), e.title, el("small", {}, ` ${e.start < monday ? "until" : `${shortDate(e.start)} to`} ${shortDate(e.end)}`)))) : null;

  // on a phone: one day at a time, chosen from a strip of days (each one a place to drop a task too)
  const phone = isPhone();
  let pills = null;
  let sel = null;
  if (phone) {
    sel = shownDays.includes(ui.phoneDay) ? ui.phoneDay : shownDays.includes(todayIso()) ? todayIso() : shownDays[0];
    ui.phoneDay = sel;
    pills = el("div", { class: "day-pills", role: "tablist", "aria-label": "Days" }, shownDays.map((day) => {
      const d = new Date(`${day}T12:00:00`);
      const n = onDay(day).length;
      return el("section", { class: `day-pill${day === sel ? " on" : ""}${day === todayIso() ? " today" : ""}${day < todayIso() ? " past" : ""}`,
        "data-zone": `day:${day}`, role: "tab", "aria-selected": String(day === sel), tabindex: "0",
        "aria-label": `${d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}, ${n} ${n === 1 ? "task" : "tasks"}`,
        onclick: () => { ui.phoneDay = day; render(); },
        onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ui.phoneDay = day; render(); } } },
      el("span", { class: "dow" }, d.toLocaleDateString(undefined, { weekday: "narrow" })),
      el("span", { class: "dom" }, String(d.getDate())),
      el("span", { class: "n" }, n ? String(n) : ""),
      el("ul", { class: "list" }));
    }));
  }
  const board = el("div", { class: `week-board${phone ? " one-day" : ""}`, style: { "--cols": String(shownDays.length + 1) } });
  for (const day of shownDays) {
    if (phone && day !== sel) continue;
    const d = new Date(`${day}T12:00:00`);
    const isToday = day === todayIso();
    const past = day < todayIso();
    const weekend = !isWorkDay(day);
    const evs = calendarCovers(day) ? eventsOn(day) : [];
    const oneDay = evs.filter((e) => e.all_day && e.days <= 1);
    const timed = evs.filter((e) => !e.all_day && (ctx === "both" || e.context === ctx));
    const meetingMins = timed.reduce((n, e) => n + Math.round((new Date(e.end) - new Date(e.start)) / 60000), 0);
    const tasks = onDay(day);
    const more = timed.length - EVENTS_SHOWN;
    const longDay = d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
    const col = el("section", { class: `wk-day${isToday ? " today" : ""}${past ? " past" : ""}${weekend ? " weekend" : ""}${tasks.length ? "" : " no-tasks"}`, "data-zone": `day:${day}`, "aria-label": longDay },
      el("button", { class: "wk-day-head", type: "button", title: `Open ${longDay}`, onclick: () => openDay(day) },
        el("span", { class: "dow" }, d.toLocaleDateString(undefined, { weekday: "short" })),
        el("span", { class: "dom" }, String(d.getDate())),
        isToday ? el("span", { class: "chip sm today-chip" }, "Today") : null,
        el("span", { class: "count" }, tasks.length ? `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}` : ""),
        icon("chevron_right")),
      meetingMins ? el("div", { class: "load", title: `${mins(meetingMins)} of meetings` },
        el("span", { class: "bar", style: { width: `${Math.min(100, Math.round(meetingMins / workMins * 100))}%` } }),
        el("small", {}, `${timed.length} ${timed.length === 1 ? "meeting" : "meetings"}, ${mins(meetingMins)}`)) : null);
    if (oneDay.length || timed.length) {
      col.append(el("ul", { class: "wk-events" },
        oneDay.map((e) => el("li", { class: `allday-ev ev-${e.context}`, title: label(e.context) }, el("span", { class: "dot" }), e.title)),
        timed.slice(0, EVENTS_SHOWN).map((e) => {
          const ended = new Date(e.end) <= now();
          return el("li", { class: `ev-${e.context}${ended ? " ended" : ""}`, title: [e.title, e.location, e.link ? `Open in ${e.link_app}` : ""].filter(Boolean).join(", ") },
            el(e.link ? "a" : "span", { class: "ev-line", ...eventHref(e) }, el("span", { class: "dot" }), el("b", {}, e.began ? "…" : hm(new Date(e.start))), " ", e.title));
        }),
        more > 0 ? el("li", { class: "more" }, el("button", { type: "button", onclick: () => openDay(day) }, `${more} more`)) : null));
    }
    col.append(el("ul", { class: "list" }, tasks.map((i) => row(i, { noTimer: true, noDay: true }))));
    if (!past) col.append(addOnDay(day));
    if (phone) daySwipe(col, shownDays, day);
    board.append(col);
  }
  board.append(laneAnyDay(monday, anyDay));

  return el("div", { class: "week" }, head,
    el("p", { class: "muted week-help" }, phone ? "Tap a day, or swipe across it for the next. Hold a task to drag it onto another day."
      : "Drag tasks onto a day to plan them, or back down to unplan them. Open a day for its full schedule."),
    strip, pills,
    !covered && Object.values(st.calendars || {}).some((v) => v !== "off") ? el("p", { class: "wk-note" }, "Calendars are read for this week and next only.") : null,
    hiddenTasks ? el("p", { class: "wk-note" }, `${hiddenTasks} ${hiddenTasks === 1 ? "task" : "tasks"} on ${hidden.filter((d) => onDay(d).length).map((d) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" })).join(" and ")}. `,
      el("button", { type: "button", class: "link-btn", onclick: () => setWeekShows("all") }, "Show all week")) : null,
    board, laneNotPlanned(notPlanned));
}

/* One day: its whole schedule beside the tasks planned for it, with this week's other tasks to drag in. */
function viewDay(day) {
  const monday = mondayOf(day);
  const { onDay, anyDay, notPlanned } = weekData(monday);
  const d = new Date(`${day}T12:00:00`);
  const tasks = onDay(day);
  const step = (n) => { let next = addDays(day, n); if (weekShowsWorkDays()) for (let k = 0; k < 7 && !isWorkDay(next); k++) next = addDays(next, n); return next; };
  const head = el("div", { class: "week-head" },
    el("div", { class: "week-title" },
      button("text", "Week", () => { location.hash = "#/week"; }, { icon: "arrow_back" }),
      el("h2", {}, d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })),
      day === todayIso() ? el("span", { class: "chip sm today-chip" }, "Today")
        : ["Tomorrow", "Yesterday"].includes(dayName(day)) ? el("span", { class: "sub" }, dayName(day)) : null),
    el("div", { class: "week-nav" },
      iconButton("chevron_right", "Previous day", () => openDay(step(-1)), "flip"),
      day !== todayIso() ? button("text", "Today", () => openDay(todayIso())) : null,
      iconButton("chevron_right", "Next day", () => openDay(step(1)))));
  const planned = el("section", { class: "day-tasks", "data-zone": `day:${day}`, "aria-label": `Tasks on ${dayName(day)}` },
    el("h3", { class: "section-title" }, `Planned${tasks.length ? ` (${tasks.length})` : ""}`),
    el("ul", { class: "list" }, tasks.map((i) => row(i, { noDay: true }))),
    tasks.length ? null : el("p", { class: "empty drop-hint" }, "Nothing planned. Drag a task here, or add one."),
    day >= todayIso() ? addOnDay(day) : null);
  const schedule = scheduleSection(day) || el("section", { class: "schedule" }, el("h3", { class: "section-title" }, "Schedule"),
    el("p", { class: "empty" }, "Choose calendars in Settings → Calendars to see your events here."));
  return el("div", { class: "week day-view" }, head,
    el("div", { class: "day-grid" }, schedule, el("div", { class: "day-side" }, planned, laneAnyDay(monday, anyDay, { wide: true }), laneNotPlanned(notPlanned))));
}

/* ----- Schedule: today's calendar events, in time order, with a line at now ----- */

function hm(d) { return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
function shortDate(iso) { return new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" }); }
function mins(n) { return n < 60 ? `${n} min` : n % 60 ? `${Math.floor(n / 60)}h ${n % 60}m` : `${n / 60} h`; }

/* Where an event opens: Google Calendar's page for it (to change it there), or Home Assistant's calendar. */
function eventHref(e) {
  if (!e.link) return {};
  return { href: e.link, target: e.link.startsWith("/") ? "_top" : "_blank", rel: "noopener", onclick: (ev) => ev.stopPropagation() };
}
function eventLinkButton(e) {
  if (!e.link || e.task) return null;
  const text = e.link_app === "Google Calendar" ? "Open in Google Calendar, to change it" : `Open in ${e.link_app}`;
  return el("a", { class: "icon-btn state", ...eventHref(e), title: text, "aria-label": `${text}: ${e.title}` }, icon("open_in_new"));
}

/* A day's events (the calendars are read for this week and next). Timed events crossing midnight
   are clipped to the day, marked began (started the day before) or continues (ends the next day). */
function eventsOn(day) {
  const start = new Date(`${day}T00:00:00`);
  const end = new Date(`${addDays(day, 1)}T00:00:00`);
  const out = [];
  for (const e of (S.agenda || {}).events || []) {
    if (e.all_day) { if (e.start <= day && day <= e.end) out.push(e); continue; }
    const s0 = new Date(e.start), e0 = new Date(e.end);
    if (!(s0 < end && (e0 > start || (+e0 === +s0 && s0 >= start)))) continue;
    out.push({ ...e, start: (s0 < start ? start : s0).toISOString(), end: (e0 > end ? end : e0).toISOString(), began: s0 < start, continues: e0 > end });
  }
  return out;
}
function calendarCovers(day) {
  const a = S.agenda || {};
  return !!(a.first && a.first <= day && day <= a.last);
}

function todaysAgenda(day = todayIso()) {
  const ctx = S.context.context;
  const all = eventsOn(day);
  // timed events follow Home/Work; all-day events show in every view, coloured by their side
  const events = all.filter((e) => !e.all_day && (ctx === "both" || e.context === ctx));
  // tasks due at a time today sit among the events
  const timed = S.items.filter((i) => i.status === "open" && inContext(i) && i.due && i.due.length > 10)
    .map((i) => ({ i, at: new Date(i.due) }))
    .filter(({ at }) => !isNaN(at) && at.toLocaleDateString("en-CA") === day)
    .map(({ i, at }) => ({ task: i, title: i.title, start: at.toISOString(), end: at.toISOString(), all_day: false, context: i.contexts[0] }));
  // and tasks planned for a time, as long as their estimate
  const planned = S.items.filter((i) => i.status === "open" && inContext(i) && i.planned_day === day && i.planned_time)
    .map((i) => {
      const start = new Date(`${day}T${i.planned_time}:00`);
      return { task: i, planned: true, title: i.title, start: start.toISOString(),
        end: new Date(start.getTime() + estimateOf(i).m * 60000).toISOString(), all_day: false, context: i.contexts[0] };
    });
  const allDay = all.filter((e) => e.all_day);
  const list = [...events, ...timed, ...planned].sort((a, b) => new Date(a.start) - new Date(b.start));
  return { allDay, list };
}

/* Water from the Wellbeing Tracker, on Today: a meter towards the day's goal, and a button to add a glass.
   Adding answers a water reminder that's waiting, the same as its +1 button on your phone. */
let WATER = null, waterAt = 0;
function loadWater(force) {
  if (!force && Date.now() - waterAt < 120000) return;
  waterAt = Date.now();
  api("GET", "api/wellbeing/water").then((r) => { WATER = r.water; paintWater(); }).catch(() => {});
}
function waterMeter() { const box = el("div", { class: "water", id: "water-meter", hidden: true }); fillWater(box); loadWater(); return box; }
function paintWater() { const box = document.getElementById("water-meter"); if (box) fillWater(box); }
function fillWater(box) {
  box.replaceChildren();
  box.hidden = !WATER;
  if (!WATER) return;
  const goal = WATER.goal || 8, step = WATER.step || 1, pct = Math.min(100, Math.round((WATER.today / goal) * 100));
  const unit1 = step !== 1 ? WATER.unit : /sses$/.test(WATER.unit) ? WATER.unit.slice(0, -2) : /s$/.test(WATER.unit) ? WATER.unit.slice(0, -1) : WATER.unit;
  box.append(icon("water_drop"),
    el("span", { class: "water-label" }, `Water: ${WATER.today} of ${goal} ${WATER.unit}`),
    el("span", { class: "water-bar", role: "meter", "aria-label": "Water today", "aria-valuemin": "0", "aria-valuemax": String(goal), "aria-valuenow": String(WATER.today) },
      el("span", { style: { width: pct + "%" } })),
    button("tonal", `+${step} ${unit1}`, addWater, { cls: "water-add" }));
}
async function addWater() {
  const step = (WATER && WATER.step) || 1;
  try {
    const r = await api("POST", "api/wellbeing/water", { amount: step });
    if (r.water) WATER = r.water; else if (WATER) WATER = { ...WATER, today: WATER.today + step };
    paintWater();
    toast(`Water logged: ${WATER.today} of ${WATER.goal || 8} ${WATER.unit}`);
  } catch (err) { toast(err.message, { error: true }); }
}

function nextUp() {
  const { list } = todaysAgenda();
  const t = now();
  const current = list.find((e) => !e.task && new Date(e.start) <= t && new Date(e.end) > t);
  if (current) return `Now: ${current.title}, until ${hm(new Date(current.end))}`;
  const next = list.find((e) => new Date(e.start) > t);
  if (!next) return "";
  const m = Math.round((new Date(next.start) - t) / 60000);
  return `Next: ${next.title} at ${hm(new Date(next.start))}${m <= 120 ? ` (in ${mins(Math.max(m, 1))})` : ""}`;
}

function scheduleSection(day = todayIso()) {
  const cals = Object.values(S.settings.calendars || {}).some((v) => v !== "off");
  const { allDay, list } = todaysAgenda(day);
  const isToday = day === todayIso();
  const p = dayPlan(day);
  const box = el("section", { id: "schedule", class: "schedule", "aria-label": "Schedule" },
    el("div", { class: "sched-head" }, el("h3", { class: "section-title" }, "Schedule"),
      p.free || p.planned ? el("span", { class: "sched-sum" }, planSummary(p)) : null,
      button("text", isToday ? "Plan the day" : "Plan this day", () => openPlanner(day), { icon: "schedule" })));
  if (allDay.length) {
    box.append(el("div", { class: "allday" }, el("span", { class: "muted" }, "All day"),
      allDay.map((e) => el(e.link ? "a" : "span", { class: `chip sm ev-${e.context}${e.link ? " state" : ""}`, ...eventHref(e),
        title: `${label(e.context)}${e.days > 1 ? `: ${shortDate(e.start)} to ${shortDate(e.end)}` : ""}${e.link ? `. Open in ${e.link_app}` : ""}` },
        el("span", { class: "dot" }), e.title, e.days > 1 ? el("small", {}, ` until ${shortDate(e.end)}`) : null))));
  }
  const t = now();
  const ul = el("ul", { class: "agenda" });
  let nowShown = false;
  const nowLine = () => el("li", { class: "now-line", "aria-label": `Now, ${hm(t)}` }, el("span", {}, hm(t)));
  // events already over fold into one line on today, until you ask for them
  const over = isToday ? list.filter((e) => !e.task && new Date(e.end) <= t) : [];
  const fold = over.length > 1 && !ui.showAll.earlier;
  if (over.length > 1) {
    ul.append(el("li", { class: "earlier" }, el("button", { type: "button", "aria-expanded": String(!fold),
      onclick: () => { ui.showAll.earlier = !ui.showAll.earlier; const box = document.getElementById("schedule"); if (box) box.replaceWith(scheduleSection()); } },
      icon(fold ? "expand_more" : "expand_less"), fold ? `${over.length} earlier` : "Hide earlier")));
  }
  for (const e of list) {
    if (fold && over.includes(e)) continue;
    const start = new Date(e.start);
    const end = new Date(e.end);
    if (isToday && !nowShown && start > t) { ul.append(nowLine()); nowShown = true; }
    const past = e.task && !e.planned ? false : end <= t;
    const current = (!e.task || e.planned) && start <= t && end > t;
    const length = Math.round((end - start) / 60000);
    const li = el("li", { class: `ev ev-${e.context}${past ? " past" : ""}${current ? " current" : ""}${e.task ? " task" : ""}`,
      tabindex: "0", onclick: e.task ? () => openPanel(e.task.id) : () => openEventMeeting(e) },
      el("span", { class: "when" }, el("b", {}, e.began ? "Before" : hm(start)), el("small", {}, e.task && !e.planned ? "due" : length ? mins(length) : "")),
      el("span", { class: "bar" }),
      el("span", { class: "what" },
        el("span", { class: "title" }, e.task ? icon("task_alt") : null, e.title),
        el("small", {}, [current ? `Now, until ${hm(end)}` : "", e.location && !/^microsoft teams meeting$/i.test(e.location) ? e.location : "",
          e.continues ? "continues tomorrow" : ""].filter(Boolean).join(" · "))),
      el("span", { class: "ev-acts" },
        e.join && !past ? el("a", { class: "btn tonal state join", href: e.join, target: "_blank", rel: "noopener",
          onclick: (ev) => ev.stopPropagation() }, icon("videocam"), "Join")
          : e.planned && current && S.timer.status === "idle" ? button("tonal", "Start", (ev) => { ev.stopPropagation(); startTimer("pomodoro", e.task.id); }, { icon: "play_arrow", cls: "join" })
            : null,
        eventLinkButton(e)));
    ul.append(li);
  }
  if (isToday && !nowShown && list.length) ul.append(nowLine());
  if (list.length) box.append(ul);
  else if (!calendarCovers(day) && cals) box.append(el("p", { class: "empty" }, "Calendars are read for this week and next only."));
  else box.append(el("p", { class: "empty" }, allDay.length ? `No meetings ${isToday ? "today" : "this day"}.` : `Nothing on your calendars ${isToday ? "today" : "this day"}.`));
  return box;
}

// keep the Schedule and the line at now current without redrawing the rest
setInterval(() => {
  if (!S || ui.dragging || !(ui.view === "today" || (ui.view === "week" && ui.weekDay === todayIso()))) return;
  const box = document.getElementById("schedule");
  const fresh = scheduleSection();
  if (box && fresh) box.replaceWith(fresh);
  const next = document.getElementById("next-up");
  if (next) next.textContent = nextUp();
}, 30000);

function viewToday() {
  const items = visibleItems();
  const open = items.filter((i) => i.status === "open");
  const today = open.filter((i) => i.today);
  const carried = today.filter((i) => i.carried);
  const planned = today.filter((i) => !i.carried);
  const focus = planned.filter((i) => i.focus);
  const rest = planned.filter((i) => !i.focus);
  const done = items.filter((i) => i.status === "done");
  const weekEnd = addDays(todayIso(), 6);
  const upcoming = open.filter((i) => !i.today && ((i.planned_day && i.planned_day <= weekEnd) || (!i.planned_day && i.due && dueDay(i.due) <= weekEnd)));
  const d = new Date(`${todayIso()}T12:00:00`);
  const counts = [`${today.length} to do`];
  const crit = today.filter((i) => i.importance === "critical").length;
  const high = today.filter((i) => i.importance === "high").length;
  if (crit) counts.push(`${crit} critical`);
  if (high) counts.push(`${high} high`);
  if (done.length) counts.push(`${done.length} done`);
  const frag = el("div", {},
    el("div", { class: "day-head" },
      el("h2", {}, d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })),
      el("span", { class: "sub" }, `${label(S.context.context)}: ${counts.join(", ")}`),
      el("span", { class: "sub next-up", id: "next-up" }, nextUp())),
    waterMeter());
  const setup = ui.filter === "all" && !ui.search ? setupCard() : null;
  if (setup) frag.append(setup);
  if (ui.filter === "done") {
    frag.append(section("Completed in the last week", done, "Nothing completed in the last week yet."));
    return frag;
  }
  // Every section is a drop zone: drag a task between them to focus it, plan it or complete it.
  // Focus comes first, above the calendar: it's what the day is for.
  frag.append(section("Focus", focus, "Drag a task here to make it one of today's focus tasks.", "focus"));
  if ((ui.filter === "all" || ui.filter === "today") && !ui.search) {
    const schedule = scheduleSection();
    if (schedule) frag.append(schedule);
  }
  if (carried.length) frag.append(section("Carried over", carried, "", "carried"));
  const todayBox = section(focus.length ? "Also today" : "Today", rest,
    today.length ? "Drag a task here to plan it for today." : "Nothing else planned for today. Add a task above, or pick one below.", "today");
  const unplanned = open.filter((i) => !i.today && !i.planned_day && !i.planned_week && !upcoming.includes(i));
  if (unplanned.length && !ui.search) todayBox.append(unplannedPicker(unplanned));
  frag.append(todayBox);
  frag.append(section("Done today", done, "Drag a task here to complete it.", "done", 3));
  frag.append(section("Coming up this week", upcoming, "Drag a task here to plan it for tomorrow.", "upcoming"));
  return frag;
}

/* Tasks with no day or week yet, folded under Today: open it, then add one with a tap. */
function unplannedPicker(items) {
  const open = !!ui.showAll.unplanned;
  const box = el("div", { class: "unplanned" },
    button("text", open ? "Hide unplanned" : `Add from unplanned (${items.length})`,
      () => { ui.showAll.unplanned = !open; render(); },
      { icon: open ? "expand_less" : "playlist_add" }));
  if (!open) return box;
  const limit = 8;
  const all = ui.showAll["section:unplanned"] || items.length <= limit;
  box.append(el("ul", { class: "list" }, (all ? items : items.slice(0, limit)).map((i) => row(i, { addToday: true, noTimer: true }))));
  if (!all) box.append(button("text", `Show ${items.length - limit} more`, () => { ui.showAll["section:unplanned"] = true; render(); }));
  return box;
}

function section(title, items, empty, zone, limit = 0) {
  const all = !limit || ui.showAll[`section:${zone}`] || items.length <= limit;
  const shown = all ? items : items.slice(0, limit);
  const box = el("section", { "data-zone": zone || null }, el("h3", { class: "section-title" }, limit && items.length > limit ? `${title} (${items.length})` : title));
  const list = el("ul", { class: "list" }, shown.map((i) => row(i)));
  if (items.length || zone) box.append(list);
  if (!items.length) box.append(el("p", { class: `empty${zone ? " drop-hint" : ""}` }, empty || "Nothing here."));
  if (limit && items.length > limit) {
    box.append(button("text", all ? "Show fewer" : `Show ${items.length - limit} more`, () => { ui.showAll[`section:${zone}`] = !all; render(); }));
  }
  return box;
}

function viewStreams() {
  const items = visibleItems();
  const ctx = S.context.context;
  const groups = ctx === "both" ? ["home", "work"] : [ctx];
  const frag = el("div");
  for (const g of groups) {
    const streams = S.streams.filter((s) => s.context === g && !s.archived);
    if (ctx === "both") frag.append(el("h2", { class: `group-name ${g}` }, icon(g), label(g)));
    // streams with nothing in them shrink to one line underneath, still there to drop on or add to
    const busy = streams.filter((s) => items.some((i) => i.streams.includes(s.id)));
    const quiet = streams.filter((s) => !busy.includes(s));
    if (busy.length) frag.append(el("div", { class: "board" }, busy.map((s) => streamColumn(s, items))));
    if (quiet.length) {
      frag.append(el("div", { class: "quiet-streams" }, el("span", { class: "label" }, busy.length ? "Nothing open in" : "Nothing open yet in"),
        quiet.map((s) => el("section", { class: "stream-pill", "aria-label": `${s.name}, nothing open`, "data-zone": `stream:${s.id}`,
          title: `Drag a task here to move it to ${s.name}` },
        el("span", { class: "dot", style: { background: s.color } }), el("span", { class: "name" }, s.name),
        s.todo_entity ? el("span", { class: "sync", title: `Kept in step with ${s.todo_entity}` }, icon("sync")) : null,
        iconButton("add", `Add a task to ${s.name}`, () => addInStream(s)),
        el("ul", { class: "list" })))));
    }
  }
  const loose = items.filter((i) => !i.streams.length);
  if (loose.length) frag.append(section("Without a stream", loose));
  return frag;
}

function streamColumn(s, items) {
  const mine = items.filter((i) => i.streams.includes(s.id));
  const open = mine.filter((i) => i.status === "open");
  const done = mine.filter((i) => i.status === "done");
  const all = ui.showAll[s.id];
  const shown = all ? open : open.slice(0, STREAM_LIMIT);
  // on a phone each stream folds to its header; tap it to open (it stays a place to drop a task)
  const folded = isPhone() && !(ui.openStreams || {})[s.id];
  const toggle = () => { ui.openStreams = { ...(ui.openStreams || {}), [s.id]: folded }; render(); };
  const col = el("section", { class: `stream${folded ? " folded" : ""}`, "aria-label": s.name, "data-zone": `stream:${s.id}`,
    oncontextmenu: (e) => { e.preventDefault(); addInStream(s); } },
  el("header", isPhone() ? { role: "button", tabindex: "0", "aria-expanded": String(!folded), onclick: (e) => { if (!e.target.closest("button")) toggle(); },
    onkeydown: (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); toggle(); } } } : {},
    el("span", { class: "dot", style: { background: s.color } }),
    el("h3", {}, s.name),
    el("span", { class: "count" }, open.length ? `${open.length} open` : ""),
    iconButton("add", `Add a task to ${s.name}`, () => addInStream(s)),
    isPhone() ? icon(folded ? "expand_more" : "expand_less") : null));
  if (folded) { col.append(el("ul", { class: "list" })); return col; }
  if (s.todo_entity) {
    const st = (S.todo_status || {})[s.todo_entity];
    col.append(el("div", { class: `linked${st && !st.ok ? " bad" : ""}` }, icon("sync"),
      st && !st.ok ? st.error : `Kept in step with ${s.todo_entity}`));
  }
  col.append(el("ul", { class: "list" }, shown.map((i) => row(i)), done.map((i) => row(i))));
  if (!open.length && !done.length) col.append(el("p", { class: "empty drop-hint" }, "Nothing open. Drag a task here to move it to this stream."));
  if (open.length > STREAM_LIMIT) {
    col.append(button("text", all ? "Show fewer" : `Show ${open.length - STREAM_LIMIT} more`, () => { ui.showAll[s.id] = !all; render(); }));
  }
  return col;
}

function addInStream(s) {
  const input = $("#quick-input");
  const tag = `#${s.key}`;
  if (!input.value.includes(tag)) input.value = `${input.value.trim()} ${tag} `.trimStart();
  focusQuick();
  previewQuick();
}
function isPhone() { return window.matchMedia("(max-width: 599px)").matches; }

function focusQuick() {
  if (ui.view !== "today" && ui.view !== "streams" && ui.view !== "week") location.hash = "#/today";
  document.body.classList.add("quick-open");  // on a phone, the add box only shows when asked for
  document.body.classList.remove("bar-hidden");
  setTimeout(() => { window.scrollTo({ top: 0 }); $("#quick-input").focus(); }, 0);
}

function viewDisplay() {
  const items = S.items.filter((i) => inContext(i));
  const today = items.filter((i) => i.today);
  const done = items.filter((i) => i.status === "done" && i.completed_at >= `${todayIso()}T00:00`);
  const t = S.timer;
  const side = el("div", { class: "side" });
  if (t.status === "idle") {
    side.append(el("div", { class: "phase" }, "No timer running"),
      button("filled", "Start pomodoro", () => startTimer("pomodoro"), { icon: "play_arrow" }));
  } else {
    const item = timerItem();
    side.append(
      t.status === "waiting" ? el("div", { class: "clock" }, "–") : el("div", { class: "clock", id: "clock" }, clock(timerRemaining())),
      el("div", { class: "phase" }, t.status === "waiting" ? (t.next === "focus" ? "Break's over" : "Round done") : t.phase_name,
        item ? `: ${item.title}` : ""),
      t.status === "waiting"
        ? button("filled", t.next === "focus" ? "Start focus" : "Start break", () => act("POST", "api/timer/next"))
        : button("tonal", t.status === "running" ? "Pause" : "Resume", () => act("POST", `api/timer/${t.status === "running" ? "pause" : "resume"}`),
          { icon: t.status === "running" ? "pause" : "play_arrow" }));
  }
  return el("div", { class: "wall" },
    el("div", {},
      el("div", { class: "now", id: "wall-clock" }, now().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })),
      el("div", { class: "ctx" }, `${label(S.context.context)}, ${today.length} to do today`),
      today.length || done.length
        ? el("div", { "data-zone": "wall" }, el("ul", { class: "list" }, today.map((i) => row(i, { noTimer: true })), done.map((i) => row(i, { noTimer: true }))))
        : el("p", { class: "empty" }, "All clear for today.")),
    side,
    el("a", { class: "btn tonal state exit", href: "#/today" }, icon("close"), "Leave wall view"));
}

/* ================= task sheet ================= */

function leavePanel() {
  // Stimworld's own fields save themselves; edits waiting for Sync to … are the only thing to lose
  const id = ui.openId;
  if (!id) return true;
  const waiting = pendingSyncApps(id);
  if (waiting.length && !confirm(`Leave without syncing your changes to ${waiting.join(" and ")}?`)) return false;
  clearPendingSync(id);
  flushSave(id);
  return true;
}
function openPanel(id) {
  if (ui.openId && ui.openId !== id && !leavePanel()) return;
  ui.openId = id;
  ui.openThingId = null;
  render();
}
function openThingPanel(id) {
  if (ui.openId && !leavePanel()) return;
  ui.openId = null;
  ui.openThingId = id;
  render();
  pointMapAt(id);
}
function closePanel() {
  if (!leavePanel()) return;
  ui.openId = null;
  ui.openThingId = null;
  ui.sheetFull = false;
  ui.streamsOpen = false;
  render();
}
function draft(id) { return ui.drafts[id] || (ui.drafts[id] = {}); }
function dirty(id) { return ui.drafts[id] && Object.keys(ui.drafts[id]).length > 0; }
function val(item, field) {
  const d = ui.drafts[item.id];
  return d && field in d ? d[field] : item[field];
}
function itemNow(id) { return S.items.find((i) => i.id === id); }
// Stimworld's own fields (and what goes to Home Assistant with them) save as you edit: typing after
// a pause or when you leave the field, everything else straight away.
const TYPED = new Set(["title", "description", "link"]);
function setDraft(item, field, value) {
  const d = draft(item.id);
  const cur = itemNow(item.id) || item;
  if (JSON.stringify(value ?? "") === JSON.stringify(cur[field] ?? "")) delete d[field];
  else d[field] = value;
  scheduleSave(item.id, TYPED.has(field) ? 900 : 0);
}
const saving = {};  // item id -> { timer, busy, again }
function scheduleSave(id, wait) {
  const st = saving[id] || (saving[id] = {});
  clearTimeout(st.timer);
  saveStatus(id, dirty(id) ? "Unsaved changes" : null);
  if (dirty(id)) st.timer = setTimeout(() => savePanel(id), wait);
}
function flushSave(id) {
  const st = saving[id];
  if (st) clearTimeout(st.timer);
  if (dirty(id)) savePanel(id);
}
function saveStatus(id, text) {
  const box = document.getElementById("save-status");
  if (!box || ui.openId !== id) return;
  box.textContent = text || autoSaveNote(itemNow(id));
}
function autoSaveNote(item) {
  const ha = item && (item.syncs || []).some((x) => x.app === "Home Assistant");
  return ha ? "Saves and syncs to Home Assistant as you edit" : "Saves as you edit";
}
function panelEditing() {
  const a = document.activeElement;
  return a && a.closest && a.closest("#panel") && a.matches("input, textarea, select");
}

function renderPanel() {
  const panel = $("#panel");
  const item = ui.openId ? S.items.find((i) => i.id === ui.openId) : null;
  const scrim = $("#scrim");
  const thing = !item && ui.openThingId ? thingById(ui.openThingId) : null;
  if (thing) { renderThingPanel(panel, scrim, thing); return; }
  ui.openThingId = null;
  if (!item) {
    ui.openId = null;
    panel.hidden = true;
    scrim.hidden = true;
    document.body.classList.remove("sheet-open");
    return;
  }
  if (panelEditing() && panel.dataset.id === String(item.id)) { panel.dataset.stale = "1"; return; }
  const scroll = panel.dataset.id === String(item.id) ? panel.scrollTop : 0;
  panel.dataset.id = item.id;
  panel.dataset.stale = "";
  panel.hidden = false;
  scrim.hidden = window.innerWidth >= 840;
  document.body.classList.add("sheet-open");
  const timing = S.timer.status !== "idle" && S.timer.item_id === item.id;
  const open = item.status === "open";

  const phone = isPhone();
  const head = el("div", { class: "head" }, phone ? el("div", { class: "grab", "aria-hidden": "true" }) : null,
    el("h2", {}, open ? "Task" : "Completed task"),
    item.link ? el("a", { href: item.link, target: item.link.startsWith("/") ? "_top" : "_blank", rel: "noopener", class: "icon-btn state",
      title: item.link_app ? `Open in ${item.link_app}` : SOURCE_NAMES[item.source] ? `Open in ${SOURCE_NAMES[item.source]}` : "Open link",
      "aria-label": item.link_app ? `Open in ${item.link_app}` : SOURCE_NAMES[item.source] ? `Open in ${SOURCE_NAMES[item.source]}` : "Open link" }, icon(item.kind === "email" ? "mail" : "open_in_new")) : null,
    iconButton("close", "Close (Esc)", closePanel));
  const acts = el("div", { class: "acts" },
    open ? button("filled", "Complete", () => completeItem(item), { icon: "check" })
      : button("filled", "Restore", () => act("POST", `api/items/${item.id}/reopen`, undefined, `Restored ${item.title}`), { icon: "undo" }),
    open && !timing ? button("tonal", "Pomodoro", () => startTimer("pomodoro", item.id), { icon: "play_arrow" }) : null,
    open && phone ? button("outlined", "Plan", () => openPlanMenu(item), { icon: "schedule" }) : null,
    open && !timing && !phone ? button("outlined", "Timer", () => startTimer("timer", item.id), { icon: "timer" }) : null,
    timing ? button("tonal", "Stop timer", () => act("POST", "api/timer/stop", undefined, "Timer stopped"), { icon: "stop" }) : null);
  const markers = el("div", { class: `chips markers${phone ? " scroll-row" : ""}` }, MARKERS.map(([m, text, ic]) => chip(text, {
    marker: m, pressed: !!item[m], disabled: !open, icon: ic,
    onclick: () => act("POST", `api/items/${item.id}/markers`, { [m]: !item[m] }),
  })));

  const form = el("form", { onsubmit: (e) => { e.preventDefault(); flushSave(item.id); } });
  const autoFields = new Set((item.syncs || []).filter((x) => x.how === "auto").flatMap((x) => x.fields));
  const syncMark = (field, text) => autoFields.has(field)
    ? el("span", { class: "sync-mark", title: `${text} syncs to Home Assistant as you edit` }, text, icon("sync")) : text;
  // the title: saved here as you edit, or, for an app that takes it with Sync to … (Asana), waiting for that
  const titleApp = (item.syncs || []).find((x) => x.how === "manual" && x.fields.includes("title"));
  let titleField;
  if (titleApp) {
    const app = titleApp.app;
    const waiting = (syncDrafts[item.id] || {})[`${app}:__title__`];
    titleField = outlined(
      el("span", { class: "sync-mark manual", title: `Goes to ${app} when you press Sync to ${app} (Ctrl+S)` }, "Title", el("span", { class: "app-tag" }, app)),
      el("input", { value: waiting ? waiting.text : item.title, maxlength: "300",
        oninput: (e) => { setSyncDraft(item, app, "__title__", e.target.value, item.title); titleField.classList.toggle("pending", e.target.value !== item.title); } }),
      "big");
    titleField.classList.toggle("pending", !!waiting);
  } else {
    titleField = outlined(syncMark("title", "Title"), el("input", { value: val(item, "title"), maxlength: "300",
      oninput: (e) => setDraft(item, "title", e.target.value), onblur: () => flushSave(item.id) }), "big");
  }
  form.append(el("div", { class: "title-block" }, titleField, syncsLine(item)));
  const notes = el("textarea", { rows: "4", oninput: (e) => setDraft(item, "description", e.target.value), onblur: () => flushSave(item.id) });
  notes.value = val(item, "description") || "";
  form.append(outlined(syncMark("description", "Notes"), notes));
  for (const n of item.source_notes || []) form.append(asanaNote(item, n));

  // streams: toggle any number; tap a chosen one again to make it the main one
  const chosen = val(item, "streams");
  const primary = val(item, "primary_stream_id");
  const pick = el("div", { class: "group" }, el("span", { class: "label" }, "Streams"));
  const allStreams = !phone || ui.streamsOpen;
  if (!allStreams) {  // on a phone: just the ones it's in, and Change for the rest
    pick.append(el("div", { class: "chips" },
      chosen.map((sid) => streamById(sid)).filter(Boolean).map((s) => smallChip(`${s.name}${s.id === primary && chosen.length > 1 ? " (main)" : ""}`, s.color)),
      button("text", "Change", () => { ui.streamsOpen = true; renderPanelForce(); }, { icon: "edit" })));
  }
  for (const ctx of allStreams ? ["home", "work"] : []) {
    pick.append(el("div", { class: "sub" }, label(ctx)), el("div", { class: "chips" },
      S.streams.filter((x) => x.context === ctx && !x.archived).map((s) => {
        const on = chosen.includes(s.id);
        return chip(s.name, {
          pressed: on, dot: s.color,
          title: on && primary !== s.id ? "Tap again to make this the main stream" : on ? "Main stream. Tap again to remove." : "",
          trail: on && primary === s.id && chosen.length > 1 ? icon("star", "star") : null,
          onclick: () => {
            let next = [...val(item, "streams")];
            let prim = val(item, "primary_stream_id");
            if (!on) { next.push(s.id); if (!next.includes(prim)) prim = s.id; }
            else if (prim !== s.id) prim = s.id;
            else if (next.length > 1) { next = next.filter((x) => x !== s.id); prim = next[0]; }
            setDraft(item, "streams", next);
            setDraft(item, "primary_stream_id", prim);
            renderPanelForce();
          },
        });
      })));
  }
  form.append(pick);



  form.append(el("div", { class: "group" }, el("span", { class: "label" }, "Importance"),
    seg(IMPORTANCE, val(item, "importance"), (v) => { setDraft(item, "importance", v); renderPanelForce(); })));

  const planned = val(item, "planned_day") || "";
  const dayChip = (text, iso) => chip(text, { pressed: planned === (iso || ""), onclick: () => { setDraft(item, "planned_day", iso); renderPanelForce(); } });
  form.append(el("div", { class: "group" },
    outlined("Planned for", el("input", { type: "date", value: planned, onchange: (e) => setDraft(item, "planned_day", e.target.value || null) })),
    el("div", { class: "chips" }, dayChip("Today", todayIso()), dayChip("Tomorrow", addDays(todayIso(), 1)), planned ? chip("Clear", { onclick: () => { setDraft(item, "planned_day", null); renderPanelForce(); } }) : null)));

  form.append(connectionsSection(item));
  if (reg().files_ready || filesFor(`task:${item.id}`).length) {
    form.append(el("div", { class: "group" }, el("span", { class: "label" }, "Files"), filesStrip(`task:${item.id}`, item.title)));
  }

  // More details: reminder, link, where it came from, time logged and history, folded until you open it
  const remind = val(item, "remind_at");
  const facts = el("div", { class: "facts" });
  if (duration(item.seconds)) facts.append(el("div", {}, `Time logged: ${duration(item.seconds)}${duration(item.seconds_today) ? `, ${duration(item.seconds_today)} today` : ""}`));
  if (item.source === "ha_todo") facts.append(el("div", {}, `On the Home Assistant list ${item.todo_entity}${item.syncing ? ", sending changes" : ""}`));
  if (item.source === "asana") {
    const bits = [];
    if (item.source_projects && item.source_projects.length) bits.push(`In ${item.source_projects.join(", ")}`);
    if (item.source_updated_at) bits.push(`changed in Asana ${ago(item.source_updated_at)}`);
    facts.append(el("div", {}, `${bits.join(", ")}. Completing it here completes it in Asana; deleting it only hides it here.`));
  }
  if (item.kind === "email") {
    facts.append(el("div", {}, `Email from ${item.email_from || "someone"}${item.email_received ? `, ${new Date(item.email_received).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : ""}`));
    if (item.source === "gmail") facts.append(el("div", {}, S.settings.email_done_archive
      ? "Completing it unstars and archives the email. Deleting it unstars it." : "Completing or deleting it unstars the email."));
  }
  facts.append(el("div", {}, `Added ${new Date(item.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}`));
  if (item.completed_at) facts.append(el("div", {}, `Completed ${new Date(item.completed_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}${item.completed_by === "source" ? " in Home Assistant" : ""}`));
  const extra = el("div", { class: "more-body" },
    outlined("Remind me on my phone at", el("input", { type: "datetime-local", value: remind ? remind.slice(0, 16) : "",
      onchange: (e) => setDraft(item, "remind_at", e.target.value || null) })),
    outlined("Link", el("input", { type: "url", value: val(item, "link") || "", placeholder: "https://",
      oninput: (e) => setDraft(item, "link", e.target.value || null), onblur: () => flushSave(item.id) })));
  if (item.source === "asana") {
    const fields = [item.source_score_field && item.source_score != null ? [item.source_score_field, String(item.source_score)] : null,
      item.source_status ? ["Status", item.source_status] : null, ...Object.entries(item.source_fields || {})].filter(Boolean);
    if (fields.length) extra.append(el("dl", { class: "src-fields", "aria-label": "From Asana" }, fields.flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)])));
  }
  extra.append(facts);
  const hints = [remind ? `reminder ${new Date(remind).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}` : "",
    val(item, "link") && item.source === "local" ? "link" : "", duration(item.seconds) ? `${duration(item.seconds)} logged` : "",
    item.source === "asana" ? "Asana fields" : item.kind === "email" ? "email" : ""].filter(Boolean);
  form.append(el("details", { class: "more", open: !!ui.moreOpen, ontoggle: (e) => { ui.moreOpen = e.target.open; } },
    el("summary", {}, icon("expand_more"), el("span", {}, "More details"), hints.length ? el("small", {}, hints.join(", ")) : null),
    extra));
  const manual = manualSyncApps(item);
  const waitingNow = pendingSyncApps(item.id).length > 0;
  form.append(el("div", { class: "save-line" },
    manual.length ? button("filled", `Sync to ${manual.join(" and ")}`, () => syncPanel(item.id),
      { icon: "sync", id: "sync-btn", disabled: !waitingNow, title: "Ctrl+S" }) : null,
    manual.length ? el("small", { id: "sync-hint" }, waitingNow ? "Ctrl+S syncs" : `Nothing waiting for ${manual.join(" and ")}`) : null,
    el("small", { id: "save-status", class: "save-status" }, dirty(item.id) ? "Unsaved changes" : autoSaveNote(item))));

  form.append(el("div", { class: "foot" },
    open ? button("text", "Archive", () => act("POST", `api/items/${item.id}/archive`, undefined, `Archived ${item.title}`), { icon: "archive" }) : el("span"),
    button("text", "Delete", () => act("POST", `api/items/${item.id}/delete`, undefined, `Deleted ${item.title}`).then(() => { delete ui.drafts[item.id]; ui.openId = null; render(); }), { icon: "delete", cls: "danger" })));

  if (phone) {
    // title first, then what you'd tap: Complete, Pomodoro, Plan, and the markers in one sliding row
    form.firstChild.after(acts, markers);
    panel.replaceChildren(head, form);
  } else panel.replaceChildren(head, acts, markers, form);
  panel.classList.toggle("full", phone && !!ui.sheetFull);
  panel.scrollTop = scroll;
}
function renderPanelForce() {
  const a = document.activeElement;
  if (a && a.closest && a.closest("#panel")) a.blur();
  renderPanel();
}

async function savePanel(id) {
  const st = saving[id] || (saving[id] = {});
  if (st.busy) { st.again = true; return; }
  const d = ui.drafts[id];
  const item = itemNow(id);
  if (!d || !Object.keys(d).length || !item) return;
  const sent = { ...d };
  if ("title" in sent && !String(sent.title).trim()) {  // a title being retyped: wait for it
    delete sent.title;
    if (!Object.keys(sent).length) { saveStatus(id, "Give the task a title"); return; }
  }
  const body = { ...sent };
  if ("primary_stream_id" in body) { body.primary_stream = body.primary_stream_id; delete body.primary_stream_id; }
  if (body.remind_at) body.remind_at = `${body.remind_at}:00`;
  body.expected = {};
  for (const f of ["title", "description"]) if (f in sent) body.expected[f] = item[f];
  st.busy = true;
  saveStatus(id, "Saving…");
  try {
    const data = await api("PATCH", `api/items/${id}`, body);
    const now = ui.drafts[id] || {};
    // forget only what went: anything typed while it was on its way stays, to be saved next
    for (const [k, v] of Object.entries(sent)) if (JSON.stringify(now[k]) === JSON.stringify(v)) delete now[k];
    if (data && data.items) setState(data);
    saveStatus(id, dirty(id) ? "Unsaved changes" : "Saved");
  } catch (err) {
    toast(err.message, { error: true });
    saveStatus(id, "Not saved");
    st.busy = false;
    return;  // the draft is kept; the next edit tries again
  }
  st.busy = false;
  if (st.again || dirty(id)) { st.again = false; scheduleSave(id, 0); }
}

/* ----- edits that wait for Sync to … (another app's own fields) ----- */

const syncDrafts = {};  // item id -> { "Asana:Notes": { app, name, text } }
function manualSyncApps(item) {
  return [...new Set((item.syncs || []).filter((x) => x.how === "manual").map((x) => x.app))];
}
function pendingSyncApps(id) {
  return [...new Set(Object.values(syncDrafts[id] || {}).map((x) => x.app))];
}
function clearPendingSync(id) { delete syncDrafts[id]; }
function setSyncDraft(item, app, name, text, original) {
  const d = syncDrafts[item.id] || (syncDrafts[item.id] = {});
  const key = `${app}:${name}`;
  if (text === (original || "")) delete d[key];
  else d[key] = { app, name, text };
  if (!Object.keys(d).length) delete syncDrafts[item.id];
  const btn = document.getElementById("sync-btn");
  const hint = document.getElementById("sync-hint");
  const waiting = pendingSyncApps(item.id).length > 0;
  if (btn) btn.disabled = !waiting;
  if (hint) hint.textContent = waiting ? "Ctrl+S syncs" : `Nothing waiting for ${manualSyncApps(item).join(" and ")}`;
}
async function syncPanel(id) {
  flushSave(id);
  const edits = Object.entries(syncDrafts[id] || {});
  if (!edits.length) return;
  const apps = pendingSyncApps(id);
  try {
    for (const [key, e] of edits) {
      if (e.app === "Asana" && e.name === "__title__") await act("POST", "api/asana/title", { item: id, title: e.text });
      else if (e.app === "Asana") await act("POST", "api/asana/notes", { item: id, name: e.name, text: e.text });
      delete syncDrafts[id][key];
    }
    delete syncDrafts[id];
    ui.noteEditing = null;
    toast(`Synced to ${apps.join(" and ")}`);
    renderPanelForce();
  } catch { /* the snackbar says why; what didn't go is kept */ }
}

/* "Syncs: Home Assistant, Wellbeing" under the title; each app says what goes across. */
function syncsLine(item) {
  const both = (item.syncs || []).filter((x) => x.how !== "in");
  const from = (item.syncs || []).filter((x) => x.how === "in");
  if (!both.length && !from.length) return null;
  const name = (x) => el("span", { class: "sync-app", title: x.what, tabindex: "0" }, x.app);
  const join = (list) => list.flatMap((x, i) => (i ? [", ", name(x)] : [name(x)]));
  return el("small", { class: "syncs-line" },
    ...(both.length ? ["Syncs: ", ...join(both)] : []),
    both.length && from.length ? " · " : null,
    ...(from.length ? ["From: ", ...join(from)] : []));
}

document.addEventListener("focusout", () => {
  setTimeout(() => {
    if (ui.settingsPending && ui.view === "settings" && !settingsBusy()) { ui.settingsPending = false; render(); }
    const panel = $("#panel");
    if (panel.dataset.stale === "1" && !panelEditing()) renderPanel();
  }, 0);
});

/* ================= quick add ================= */

let previewTimer = null;
function quickContext() {
  return S.context.context === "both" ? ui.quickCtx : S.context.context;
}
function previewQuick() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(async () => {
    const text = $("#quick-input").value;
    const box = $("#quick-preview");
    if (!text.trim()) { box.replaceChildren(); return; }
    try {
      const p = await api("POST", "api/quick-add/preview", { text, context: quickContext() });
      const bits = [];
      const keys = p.streams.length ? p.streams : [S.settings.default_stream[quickContext()]];
      for (const key of keys) {
        const s = S.streams.find((x) => x.key === key);
        if (s) bits.push(smallChip(s.name, s.color));
      }
      if (p.importance && p.importance !== "normal") bits.push(smallChip(p.importance === "critical" ? "Critical" : p.importance === "high" ? "High" : "Low"));
      if (p.planned_day) bits.push(smallChip(dayName(p.planned_day)));
      if (p.parent) bits.push(smallChip(p.parent.new ? `Subtask of a new task, ${p.parent.title}` : `Subtask of ${p.parent.title}`));
      box.replaceChildren(...bits);
    } catch { /* the preview is a nicety */ }
  }, 150);
}

async function submitQuick(e) {
  e.preventDefault();
  const input = $("#quick-input");
  const text = input.value.trim();
  if (!text) return;
  const extra = ui.view === "today" && !/\b(today|tomorrow|tmrw?|mon|tue|wed|thu|fri|sat|sun)\w*\s*$/i.test(text) ? { planned_day: todayIso() } : {};
  try {
    const data = await act("POST", "api/quick-add", { text, context: quickContext(), ...extra });
    input.value = "";
    $("#quick-preview").replaceChildren();
    toast(`Added ${data.item.title}`);
  } catch { /* the snackbar says why */ }
}

/* ================= settings ================= */

let haOptions = null;
function settingsBusy() {
  const a = document.activeElement;
  return a && a.closest && a.closest(".settings") && a.matches("input:not([type=checkbox]), select, textarea");
}
async function saveSettings(changes, message = "Saved") {
  await act("PATCH", "api/settings", changes, message);
}

function renderSettings(view) {
  const st = S.settings;
  const o = haOptions || { todo: [], notify: [], person: [], calendar: [], zones: [] };
  if (!haOptions) api("GET", "api/ha/options").then((x) => { haOptions = x; if (ui.view === "settings") render(); }).catch(() => { haOptions = { todo: [], notify: [], person: [], calendar: [], zones: [] }; });

  const looks = el("section", { class: "card" },
    el("h2", {}, "Appearance"),
    el("p", {}, "Match Home Assistant follows its light or dark theme (or your device's, outside Home Assistant). Saved for this browser."),
    seg([["auto", "Match Home Assistant"], ["light", "Light"], ["dark", "Dark"]], ui.theme, setTheme));

  const days = el("div", { class: "chips" }, DAYS.map((d, i) => chip(d, {
    pressed: st.working_days.includes(i),
    onclick: () => {
      const set = new Set(st.working_days);
      if (set.has(i)) set.delete(i); else set.add(i);
      saveSettings({ working_days: [...set] });
    },
  })));
  const ctx = el("section", { class: "card" },
    el("h2", {}, "Home and Work"),
    el("p", {}, `Auto shows Work at your work zone, the working-from-home choice when you're home during working hours, and Home the rest of the time. Right now: ${S.context.auto_reason.toLowerCase()}.`),
    el("div", { class: "group" }, el("span", { class: "label" }, "Working days"), days),
    el("div", { class: "grid2" },
      outlined("Work starts", el("input", { type: "time", value: st.work_start, onchange: (e) => saveSettings({ work_start: e.target.value }) })),
      outlined("Work ends", el("input", { type: "time", value: st.work_end, onchange: (e) => saveSettings({ work_end: e.target.value }) })),
      outlined("Working from home shows", select([["both", "Both"], ["work", "Work"], ["home", "Home"]], st.wfh_context, (v) => saveSettings({ wfh_context: v }))),
      outlined("Where you are comes from", select(o.person, st.presence_entity, (v) => saveSettings({ presence_entity: v }), "Nobody (time only)")),
      outlined("Your work zone", select(o.zones, st.work_zone_name, (v) => saveSettings({ work_zone_name: v }))),
      outlined("Public holidays calendar", select(o.calendar, st.holiday_calendar, (v) => saveSettings({ holiday_calendar: v }), "None"))));

  const calStatus = (S.agenda || {}).status || {};
  const cals = el("section", { class: "card", id: "card-calendars" },
    el("h2", {}, "Calendars"),
    el("p", {}, "Events from these calendars show on Today in time order, with Home or Work tasks. Only each event's title, time, place and meeting link are read: never its description."),
    o.calendar.length ? el("div", { class: "cal-list" }, o.calendar.map((c) => {
      const v = (st.calendars || {})[c.entity_id] || "off";
      const cs = calStatus[c.entity_id];
      return el("div", { class: "row-line" },
        el("span", {}, c.name, cs ? el("small", { class: cs.ok ? "muted" : "error-text" }, cs.ok ? ` · ${cs.count} today` : ` · ${cs.error}`) : null),
        seg([["home", "Home"], ["work", "Work"], ["off", "Off"]], v,
          (x) => saveSettings({ calendars: { ...(st.calendars || {}), [c.entity_id]: x } }, x === "off" ? `${c.name} is off Today` : `${c.name} shows with ${label(x)}`), "tiny"));
    })) : el("p", { class: "empty" }, haOptions ? "No calendars in Home Assistant yet." : "Looking for your calendars…"));

  const p = st.pomodoro;
  const num = (key, text, max) => outlined(text, el("input", { type: "number", min: "1", max: String(max), value: p[key],
    onchange: (e) => saveSettings({ pomodoro: { [key]: Number(e.target.value) } }) }));
  const pomo = el("section", { class: "card" },
    el("h2", {}, "Pomodoro"),
    el("div", { class: "grid2" }, num("focus", "Focus (minutes)", 240), num("short_break", "Short break (minutes)", 240),
      num("long_break", "Long break (minutes)", 240), num("rounds", "Rounds before a long break", 12)),
    el("div", {},
      switchRow("Start breaks by themselves", p.auto_start_breaks, (v) => saveSettings({ pomodoro: { auto_start_breaks: v } })),
      switchRow("Start the next focus round by itself", p.auto_start_focus, (v) => saveSettings({ pomodoro: { auto_start_focus: v } }))));

  const targets = o.notify.length ? el("div", { class: "chips" }, o.notify.map((n) => chip(n.replace("notify.mobile_app_", "").replace("notify.", ""), {
    pressed: st.notify_targets.includes(n), icon: "notifications",
    onclick: () => {
      const set = new Set(st.notify_targets);
      if (set.has(n)) set.delete(n); else set.add(n);
      saveSettings({ notify_targets: [...set] });
    },
  }))) : el("p", { class: "empty" }, haOptions ? "No phones found. Install the Home Assistant Companion app and sign in." : "Looking for your phones…");
  const notes = el("section", { class: "card", id: "card-notifications" },
    el("h2", {}, "Phone notifications"),
    el("p", {}, "Sent through the Home Assistant Companion app, with buttons to start the next round, skip, or tick a reminder off."),
    el("div", { class: "group" }, el("span", { class: "label" }, "Send to"), targets),
    el("div", {},
      switchRow("When a focus round or break ends", st.notify_pomodoro, (v) => saveSettings({ notify_pomodoro: v })),
      switchRow("Task reminders", st.notify_reminders, (v) => saveSettings({ notify_reminders: v }))),
    st.notify_targets.length ? el("div", {}, button("outlined", "Send a test", () => act("POST", "api/notify-test", undefined, "Sent a test notification"), { icon: "notifications" })) : null);

  const streams = el("section", { class: "card", id: "card-streams" }, el("h2", {}, "Streams"),
    el("p", {}, "Streams group your tasks. Each belongs to Home or Work, and a task can sit in several. Link a stream to a Home Assistant to-do list to keep the two in step."));
  for (const g of ["home", "work"]) {
    streams.append(el("h3", {}, label(g)));
    const mine = S.streams.filter((s) => s.context === g);
    const live = mine.filter((x) => !x.archived);
    for (const s of mine) {
      const pos = live.indexOf(s);
      streams.append(el("div", { class: `stream-edit${s.archived ? " archived" : ""}` },
        el("input", { type: "color", class: "swatch", value: s.color, "aria-label": `${s.name} colour`, onchange: (e) => act("PATCH", `api/streams/${s.id}`, { color: e.target.value }) }),
        outlined("Name", el("input", { value: s.name, onchange: (e) => act("PATCH", `api/streams/${s.id}`, { name: e.target.value }, "Renamed") }), "dense"),
        outlined("Side", select([["home", "Home"], ["work", "Work"]], s.context, (v) => act("PATCH", `api/streams/${s.id}`, { context: v })), "dense"),
        outlined("To-do list", select(o.todo, s.todo_entity, (v) => act("PATCH", `api/streams/${s.id}`, { todo_entity: v || null }, v ? "Linked. Syncing now." : "Unlinked"), "None"), "dense"),
        el("div", { class: "moves" },
          s.archived ? button("text", "Restore", () => act("PATCH", `api/streams/${s.id}`, { archived: false })) : [
            iconButton("arrow_upward", `Move ${s.name} up`, () => moveStream(live, pos, -1)),
            iconButton("arrow_downward", `Move ${s.name} down`, () => moveStream(live, pos, 1)),
            iconButton("archive", `Archive ${s.name}`, () => act("PATCH", `api/streams/${s.id}`, { archived: true }, `Archived ${s.name}`))])));
      const moves = streams.lastChild.querySelectorAll(".moves .icon-btn");
      if (moves.length) { moves[0].disabled = pos <= 0; moves[1].disabled = pos >= live.length - 1; }
    }
  }
  const newName = el("input", { placeholder: " " });
  let newCtx = "home";
  const ctxPick = select([["home", "Home"], ["work", "Work"]], "home", (v) => { newCtx = v; });
  streams.append(el("form", { class: "inline", onsubmit: (e) => {
    e.preventDefault();
    act("POST", "api/streams", { name: newName.value, context: newCtx }, `Added ${newName.value}`).then(() => { newName.value = ""; });
  } }, outlined("New stream", newName, "dense"), outlined("Side", ctxPick, "dense"), button("tonal", "Add stream", null, { submit: true, icon: "add" })));
  streams.append(el("div", { class: "grid2" },
    ...["home", "work"].map((c) => outlined(`New ${label(c)} tasks go to`,
      select(S.streams.filter((s) => s.context === c && !s.archived).map((s) => [s.key, s.name]), S.settings.default_stream[c],
        (v) => saveSettings({ default_stream: { [c]: v } }))))));

  const em = S.email_status || { gmail: {} };
  const g = em.gmail || {};
  const viaScript = g.method === "bridge";
  const status = !g.configured ? null
    : g.ok === false ? el("p", { class: "error-text" }, g.error)
      : el("p", {}, `Connected ${viaScript ? "through your Google script" : "with an app password"}${g.account ? ` as ${g.account}` : ""}. `
        + (g.at ? `Checked ${new Date(g.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}, ${g.starred || 0} starred.` : "Not checked yet."));
  const gmailBlock = [el("h3", {}, "Gmail"), status || el("p", {}, "Not connected. Star an email in Gmail and it becomes a task here."),
    el("div", { class: "inline" },
      !g.configured ? button("filled", "Set up Gmail", () => gmailWizard(), { icon: "mail" })
        : g.ok === false ? button("filled", "Fix it", () => gmailWizard(3)) : button("outlined", viaScript ? "Change the script address" : "Switch to the Google script (no password)", () => gmailWizard(viaScript ? 3 : 0)),
      viaScript ? button("text", "Disconnect", () => saveSettings({ gmail_bridge_url: "" }, "Gmail disconnected"), { cls: "danger", icon: "link_off" }) : null)];
  const mail = el("section", { class: "card", id: "card-email" }, el("h2", {}, "Email"),
    el("p", {}, "Star an email in Gmail and it becomes a task. Only the subject, sender, date and a link come across; the email itself stays in Gmail."),
    ...gmailBlock,
    el("div", { class: "grid2" },
      outlined("Starred Gmail goes to", select(S.streams.filter((x) => !x.archived).map((x) => [x.key, `${x.name} (${label(x.context)})`]),
        st.email_stream.gmail, (v) => saveSettings({ email_stream: { gmail: v } })))),
    switchRow("Completing a task archives the email too", st.email_done_archive, (v) => saveSettings({ email_done_archive: v })),
    g.configured ? el("div", {}, button("tonal", "Check Gmail now", () => act("POST", "api/email/sync"), { icon: "sync" })) : null,
    el("h3", {}, "Outlook"),
    el("p", {}, (em.outlook && em.outlook.at)
      ? `Flagged emails last arrived ${new Date(em.outlook.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}.`
      : "Not connected yet. Flagged Outlook emails can be sent in with the stimworld.import_email action."),
    el("div", { class: "grid2" },
      outlined("Flagged Outlook goes to", select(S.streams.filter((x) => !x.archived).map((x) => [x.key, `${x.name} (${label(x.context)})`]),
        st.email_stream.outlook, (v) => saveSettings({ email_stream: { outlook: v } })))));

  const asana = asanaCard();

  const more = el("section", { class: "card" }, el("h2", {}, "More"),
    el("div", { class: "inline" },
      button("tonal", "Sync to-do lists now", () => act("POST", "api/sync", undefined, "Synced with Home Assistant"), { icon: "sync" }),
      button("outlined", "Archived tasks", showArchive, { icon: "archive" }),
      button("outlined", "Recent activity", showActivity, { icon: "history" })),
    el("div", { id: "more-list" }),
    el("p", { class: "empty" }, `Stimworld ${S.version}. Keys: 1 Today, 2 Week, 3 Streams, 4 Settings, N add, / search, H W B switch (A auto), P pomodoro, D dark or light, Ctrl+Z undo, Ctrl+S sync a task, Esc close.`));

  // Each card folds to its name and a one-line summary; Connections stays open as the overview.
  const asanaCfg = (S.settings.asana || {});
  const asanaSt = S.asana_status || {};
  const onCals = o.calendar.filter((c) => ((st.calendars || {})[c.entity_id] || "off") !== "off").map((c) => `${c.name} (${label(st.calendars[c.entity_id])})`);
  const homeStreams = S.streams.filter((x) => !x.archived && x.context === "home").length;
  const workStreams = S.streams.filter((x) => !x.archived && x.context === "work").length;
  const gm = ((S.email_status || {}).gmail) || {};
  const folds = [
    [looks, "appearance", { auto: "Matches Home Assistant", light: "Light", dark: "Dark" }[ui.theme] || ""],
    [ctx, "home-work", `Work ${dayRange(st.working_days)}, ${st.work_start} to ${st.work_end}`],
    [cals, "calendars", onCals.length ? onCals.join(", ") : "None on Today"],
    [pomo, "pomodoro", `${p.focus} min focus, ${p.short_break} min break, ${p.long_break} min after ${p.rounds} rounds`],
    [notes, "notifications", st.notify_targets.length ? `To ${st.notify_targets.map((n) => n.replace("notify.mobile_app_", "").replace("notify.", "")).join(", ")}` : "Off: no phone chosen"],
    [mail, "email", gm.ok ? `Gmail connected${gm.account ? `: ${gm.account}` : ""}` : gm.configured ? "Gmail needs attention" : "Not set up"],
    [asana, "asana", asanaSt.enabled ? `On, ${asanaCfg.all_open ? "all open tasks" : "a slice"}` : asanaSt.configured ? "Connected, nothing coming in yet" : "Not set up"],
    [streams, "streams", `${homeStreams} Home, ${workStreams} Work`],
    [more, "more", `Stimworld ${S.version}`],
  ];
  view.replaceChildren(el("div", { class: "settings" }, connectionsCard(), ...folds.map(([card, id, summary]) => foldCard(card, id, summary))));
}

/* Work days as people say them: "Mon to Fri", or "Mon, Wed and Fri". */
function dayRange(days) {
  const d = [...days].sort((a, b) => a - b);
  if (!d.length) return "no days";
  if (d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1] + 1)) return `${DAYS[d[0]]} to ${DAYS[d[d.length - 1]]}`;
  const names = d.map((i) => DAYS[i]);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
}

/* A Settings card folded to its title and summary; its body opens on click and stays open while you're here. */
function foldCard(card, id, summary) {
  if (!card) return null;
  if (!card.id) card.id = `card-${id}`;
  const name = card.id.replace(/^card-/, "");
  const open = ui.openCards.has(name);
  const h2 = card.querySelector(":scope > h2");
  const title = h2 ? h2.textContent : name;
  const body = el("div", { class: "card-body", id: `${card.id}-body` });
  for (const child of [...card.childNodes]) if (child !== h2) body.append(child);
  const head = el("button", { type: "button", class: "card-head", "aria-expanded": String(open), "aria-controls": body.id,
    onclick: () => { if (ui.openCards.has(name)) ui.openCards.delete(name); else ui.openCards.add(name); render(); } },
    el("span", { class: "card-title" }, el("h2", {}, title), summary ? el("small", {}, summary) : null), icon("expand_more"));
  body.hidden = !open;
  card.classList.add("fold");
  card.classList.toggle("open", open);
  card.replaceChildren(head, body);
  return card;
}

/* ----- Asana: choose the slice, see what it brings in, then turn it on ----- */

const MARKER_NAMES = [["", "Nothing"], ["in_progress", "In progress"], ["waiting", "Waiting"], ["watching", "Watching"], ["ongoing", "Ongoing"]];
const WHY = { recent: "changed lately", due: "due soon", tag: "tagged", all: "as open tasks", dependency: "in the way of another" };

/* ----- Asana: the fields that decide what you work on -----
   An ordered list: the first field sorts, the next settles ties. Tick to use, untick to keep it for later,
   drag (or the arrows) to reorder, × to remove. Each field: how to sort, and what to bring in or leave out. */

const SORT_NUMBER = [["high", "Higher first"], ["low", "Lower first"], ["none", "Don't sort by it"]];
const SORT_DROPDOWN = [["first", "In Asana's order"], ["last", "Reversed"], ["none", "Don't sort by it"]];
const TYPE_NAME = { number: "number", enum: "dropdown", multi_enum: "multi-select" };

const openRules = new Set();  // fields whose values are showing

function newRule(f) {
  return { field: f.name, on: true, sort: f.type === "number" ? "high" : "none", at_least: null, at_most: null, bring: [], leave: [], markers: {} };
}

function rulesEditor(rules, fields, onchange) {
  const byName = Object.fromEntries(fields.map((f) => [f.name, f]));
  const set = (i, patch) => onchange(rules.map((r, n) => n === i ? { ...r, ...patch } : r));
  const move = (from, to) => {
    if (to < 0 || to >= rules.length || from === to) return;
    const next = [...rules];
    next.splice(to, 0, next.splice(from, 1)[0]);
    onchange(next);
  };
  const ticked = rules.filter((r) => r.on);
  const list = el("ol", { class: "rules", "aria-label": "Fields, in order" });

  rules.forEach((r, i) => {
    const f = byName[r.field];
    const isNumber = f ? f.type === "number" : (r.at_least !== null || r.at_most !== null || r.sort === "high" || r.sort === "low");
    const sortOpts = isNumber ? SORT_NUMBER : SORT_DROPDOWN;
    const place = r.on && r.sort !== "none" ? ticked.filter((x) => x.sort !== "none").indexOf(r) : -1;
    const handle = el("span", { class: "rule-handle", title: "Drag to reorder", "aria-hidden": "true" }, icon("drag_indicator"));
    const head = el("div", { class: "rule-head" },
      handle,
      el("label", { class: "rule-name" },
        el("input", { type: "checkbox", checked: r.on, onchange: (e) => set(i, { on: e.target.checked }) }),
        el("span", {}, el("b", {}, r.field),
          el("small", {}, f ? `${TYPE_NAME[f.type] || f.type}, on ${f.used} open ${f.used === 1 ? "task" : "tasks"}` : "Not on any open task now"))),
      r.on ? outlined("Sort", select(sortOpts, r.sort, (v) => set(i, { sort: v })), "dense rule-sort") : el("span", { class: "muted rule-off" }, "Not used"),
      el("span", { class: "rule-tools" },
        place >= 0 ? el("span", { class: "rule-place", title: place === 0 ? "Sorts first" : "Settles ties" }, place === 0 ? "1st" : `then ${place + 1}`) : null,
        iconButton("arrow_upward", `Move ${r.field} up`, () => move(i, i - 1)),
        iconButton("arrow_downward", `Move ${r.field} down`, () => move(i, i + 1)),
        iconButton("close", `Remove ${r.field}`, () => onchange(rules.filter((_, n) => n !== i)))));
    const row = el("li", { class: `rule ${r.on ? "" : "off"}`, "data-i": String(i) }, head);

    if (r.on && f && isNumber) {
      const low = r.sort === "low";
      const key = low ? "at_most" : "at_least";
      row.append(el("div", { class: "rule-body" },
        outlined(low ? "Always bring in at most" : "Always bring in at least", el("input", { type: "number", value: r[key] ?? "", placeholder: "off",
          onchange: (e) => set(i, { [key]: e.target.value === "" ? null : Number(e.target.value), [low ? "at_least" : "at_most"]: null }) }), "dense"),
        f.max !== null ? el("small", { class: "muted" }, `Your open tasks run from ${f.min} to ${f.max}.`) : null));
    } else if (r.on && f && f.values.length) {
      const state = (v) => r.bring.includes(v) ? "in" : r.leave.includes(v) ? "out" : "";
      const pick = (v, to) => set(i, {
        bring: to === "in" ? [...r.bring.filter((x) => x !== v), v] : r.bring.filter((x) => x !== v),
        leave: to === "out" ? [...r.leave.filter((x) => x !== v), v] : r.leave.filter((x) => x !== v),
      });
      const marker = (v, m) => { const ms = { ...r.markers }; if (m) ms[v] = m; else delete ms[v]; set(i, { markers: ms }); };
      const open = openRules.has(r.field);
      const toggle = () => { if (open) openRules.delete(r.field); else openRules.add(r.field); onchange(rules); };
      const names = (list) => list.length > 4 ? `${list.slice(0, 4).join(", ")} and ${list.length - 4} more` : list.join(", ");
      const marks = Object.entries(r.markers);
      const summary = [r.bring.length ? `Always: ${names(r.bring)}` : "", r.leave.length ? `Never: ${names(r.leave)}` : "",
        marks.length ? `Markers: ${marks.length}` : ""].filter(Boolean).join(". ");
      row.append(el("div", { class: "rule-body" },
        el("div", { class: "rule-summary" }, el("span", { class: "muted" }, summary || "Sorting only: no values chosen."),
          button("text", open ? "Done" : "Choose values", toggle, { icon: open ? "check" : "edit_note" }))));
      if (open) row.append(el("div", { class: "rule-body" },
        el("table", { class: "vals" },
          el("thead", {}, el("tr", {}, el("th", {}, "Value"), el("th", {}, "Bring in?"), el("th", {}, "Shows as"))),
          el("tbody", {}, f.values.map((v) => el("tr", { class: state(v.name) },
            el("td", {}, el("span", {}, v.name), el("small", { class: "muted" }, v.count ? ` ${v.count} open${v.in !== undefined ? `, ${v.in} in` : ""}` : " none open")),
            el("td", {}, seg([["in", "Always"], ["", "Maybe"], ["out", "Never"]], state(v.name), (to) => pick(v.name, to), "tiny")),
            el("td", {}, select(MARKER_NAMES, r.markers[v.name] || "", (m) => marker(v.name, m))))))),
        el("small", { class: "muted" }, "Always: comes in whatever else. Never: stays out whatever else. Maybe: comes in if another rule brings it in.")));
    }
    // drag by the handle
    handle.addEventListener("pointerdown", (e) => {
      // listen on the window: moving the row in the page would drop a pointer capture
      e.preventDefault();
      row.classList.add("lifting");
      let to = i;
      const rows = () => [...list.children];
      const onMove = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        for (const other of rows()) {
          if (other === row) continue;
          const box = other.getBoundingClientRect();
          if (ev.clientY > box.top && ev.clientY < box.bottom) {
            if (ev.clientY < box.top + box.height / 2) list.insertBefore(row, other); else list.insertBefore(row, other.nextSibling);
            break;
          }
        }
        to = rows().indexOf(row);
      };
      const onUp = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        row.classList.remove("lifting");
        if (to !== i) move(i, to);
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    });
    list.append(row);
  });

  const available = fields.filter((f) => f.can_decide && f.used && !rules.some((r) => r.field === f.name));
  const adder = select(available.map((f) => [f.name, `${f.name} (${TYPE_NAME[f.type]}, on ${f.used})`]), "",
    (v) => { const f = byName[v]; if (f) onchange([...rules, newRule(f)]); }, "Add a field…");
  return el("div", { class: "rules-editor" },
    rules.length ? list : el("p", { class: "empty" }, "No fields yet. Add the ones you use to decide what to work on."),
    available.length ? outlined("Add a field", adder, "dense rule-add") : null);
}

function asanaDraft(changes) {
  Object.assign(ui.asana.draft, changes);
  asanaPreview();
}
let asanaTimer = null;
function asanaPreview(immediate) {
  clearTimeout(asanaTimer);
  asanaTimer = setTimeout(async () => {
    ui.asana.loading = true;
    try { ui.asana.preview = await api("POST", "api/asana/preview", ui.asana.draft); }
    catch (err) { toast(err.message, { error: true }); }
    ui.asana.loading = false;
    if (ui.view !== "settings") return;
    const box = document.getElementById("asana-preview");
    if (settingsBusy() && box && ui.asana.preview) {
      // someone's typing in Settings: update the counts only, and redraw the rest when they're done
      box.replaceWith(previewBlock(ui.asana.preview));
      const bring = document.getElementById("asana-bring");
      if (bring) bring.lastChild.textContent = `Bring in these ${ui.asana.preview.bringing}`;
      ui.settingsPending = true;
    } else render();
  }, immediate ? 0 : 250);
}
async function asanaSave(extra = {}) {
  const body = { ...ui.asana.draft, ...extra };
  await act("PATCH", "api/settings", { asana: body }, extra.enabled === true ? "Asana is on: your slice is coming in"
    : extra.enabled === false ? "Asana is off: its tasks have left your lists" : "Saved");
  ui.asana.draft = {};
  asanaPreview(true);
}

function previewBlock(p) {
  const reasons = Object.entries(p.by_reason).map(([k, n]) => `${n} ${WHY[k] || `by ${k}`}`).join(", ");
  return el("div", { class: "preview", id: "asana-preview", "aria-live": "polite" },
    el("div", { class: "big" }, `${p.bringing}`, el("span", {}, ` of ${p.open} open tasks would come in`)),
    el("p", {}, [p.subtasks_inside ? `${p.subtasks_inside} subtasks inside them. ` : "", p.over_cap ? `${p.over_cap} more match but are over your limit. ` : "",
      reasons ? `Why: ${reasons}.` : ""].join("")),
    p.sample.length ? el("ul", { class: "log" }, p.sample.map((x) => el("li", {},
      x.title, el("span", { class: "muted" }, ` · ${[...x.fields.map(([n, v]) => `${n} ${v}`), x.project, x.modified ? `updated ${ago(x.modified)}` : ""].filter(Boolean).join(", ")}`)))) : null);
}

function asanaCard() {
  const st = S.asana_status || {};
  const card = el("section", { class: "card", id: "card-asana" }, el("h2", {}, "Asana"));
  if (!st.configured) {
    card.append(el("p", {}, "Bring in the slice of your Asana that matters this week: by Status, priority score, recent changes and due dates. Nothing comes in until you've seen what would."),
      el("div", {}, button("filled", "Set up Asana", () => asanaWizard(), { icon: "task_alt" })));
    return card;
  }
  if (!st.enabled && st.ok !== false) {
    card.append(el("p", {}, `Connected${st.user ? ` as ${st.user}` : ""}. Nothing is coming in yet.`),
      el("div", { class: "inline" }, button("filled", "Choose what comes in", () => asanaWizard(2)),
        st.token_source !== "config" ? button("text", "Disconnect", () => act("DELETE", "api/asana/token"), { cls: "danger", icon: "link_off" }) : null));
    return card;
  }
  if (!ui.asana.preview && !ui.asana.loading && st.ok) asanaPreview(true);
  const p = ui.asana.preview;
  const cfg = p ? { ...p.config } : {};
  card.append(
    el("p", { class: st.ok === false ? "error-text" : "" }, st.ok === false ? st.error
      : `Connected as ${st.user || "you"}. ${st.cached || 0} open tasks assigned to you, read ${st.last_sync ? ago(st.last_sync) : "not yet"}.`),
    el("div", { class: "inline" },
      button("tonal", "Read Asana again", () => act("POST", "api/asana/refresh").then(() => asanaPreview(true)), { icon: "sync" }),
      (st.workspaces || []).length > 1 ? outlined("Workspace", select(st.workspaces.map((w) => [w.gid, w.name]), cfg.workspace || st.workspace,
        (v) => asanaDraft({ workspace: v })), "dense") : null));
  if (!p) { card.append(el("p", { class: "empty" }, "Reading your tasks…")); return card; }

  const rules = cfg.rules || [];
  const pickSet = (key, value) => {
    const set = new Set(cfg[key] || []);
    if (set.has(value)) set.delete(value); else set.add(value);
    asanaDraft({ [key]: [...set] });
  };
  const num = (key, text, hint) => outlined(text, el("input", { type: "number", value: cfg[key] ?? "", placeholder: hint || "",
    onchange: (e) => asanaDraft({ [key]: e.target.value === "" ? null : Number(e.target.value) }) }), "dense");

  card.append(el("h3", {}, "Fields that decide what you work on"),
    el("p", {}, "Tick the fields you use. The first one sorts your tasks, the next settles ties, and so on; then the most recently changed. Add or remove fields any time."),
    rulesEditor(rules, p.fields, (next) => asanaDraft({ rules: next })));

  card.append(el("h3", {}, "Also bring in"),
    switchRow("All my open tasks (unless a field says Never)", !!cfg.all_open, (v) => asanaDraft({ all_open: v })),
    el("p", {}, cfg.all_open ? "Every open task assigned to you comes in, apart from any a field leaves out. Your fields still set the order. Up to the most you allow."
      : "An open task comes in when any field above brings it in, or any of these is true, unless a field leaves it out. Up to the most you allow."),
    el("div", { class: "grid2" },
      num("modified_days", "Changed in the last (days)", "0 = off"),
      num("due_days", "Due in the next (days)", "0 = off"),
      outlined("Tagged in Asana with", el("input", { value: cfg.tag || "", placeholder: "stimworld", onchange: (e) => asanaDraft({ tag: e.target.value }) }), "dense"),
      num("cap", "The most to bring in", "150")));

  card.append(previewBlock(p));

  const firstNumber = rules.find((r) => r.on && (p.fields.find((f) => f.name === r.field) || {}).type === "number");
  card.append(el("h3", {}, "How they look here"), el("div", { class: "grid2" },
    firstNumber ? num("high_at", `High importance from ${firstNumber.field}`, "off") : null,
    firstNumber ? num("critical_at", `Critical from ${firstNumber.field}`, "off") : null,
    outlined("Projects go to", select(S.streams.filter((x) => !x.archived).map((x) => [x.key, `${x.name} (${label(x.context)})`]), cfg.default_stream,
      (v) => asanaDraft({ default_stream: v })))));
  const others = p.fields.filter((f) => !rules.some((r) => r.field === f.name) && f.used);
  if (others.length) {
    card.append(el("div", { class: "group" }, el("span", { class: "label" }, "Also show these fields on tasks"),
      el("div", { class: "chips" }, others.slice(0, 16).map((f) => chip(f.name, { pressed: (cfg.show_fields || []).includes(f.name), onclick: () => pickSet("show_fields", f.name) })))));
  }
  // notes: text fields read on the task (any called Notes or Next steps, until you choose)
  const texts = p.fields.filter((f) => f.type === "text" && f.used);
  const noteNames = cfg.notes_fields == null ? texts.filter((f) => /note|next.?step/i.test(f.name)).map((f) => f.name) : cfg.notes_fields;
  card.append(el("div", { class: "group" }, el("span", { class: "label" }, "Notes to read on tasks"),
    texts.length ? el("div", { class: "chips" }, texts.slice(0, 12).map((f) => chip(f.name, { pressed: noteNames.includes(f.name),
      onclick: () => asanaDraft({ notes_fields: noteNames.includes(f.name) ? noteNames.filter((n) => n !== f.name) : [...noteNames, f.name] }) }))) : null,
    switchRow("Each task's description too", !!cfg.description, (v) => asanaDraft({ description: v })),
    el("small", { class: "muted" }, "Shown in the open task under its notes. They're read from Asana; edit them there.")));
  const projects = p.projects.filter((x) => x.gid).slice(0, 12);
  if (projects.length) {
    card.append(el("div", { class: "group" }, el("span", { class: "label" }, "Send some projects to their own stream"),
      el("div", { class: "grid2" }, projects.map((pr) => outlined(`${pr.name} (${pr.count} coming in)`,
        select(S.streams.filter((x) => !x.archived).map((x) => [x.key, x.name]), (cfg.project_streams || {})[pr.gid] || "",
          (v) => { const ps = { ...(cfg.project_streams || {}) }; if (v) ps[pr.gid] = v; else delete ps[pr.gid]; asanaDraft({ project_streams: ps }); },
          "Same as the rest"), "dense")))));
  }
  if (st.token_source !== "config") card.append(el("div", {}, button("text", "Disconnect Asana", () => act("DELETE", "api/asana/token"), { cls: "danger", icon: "link_off" })));
  const dirtyDraft = Object.keys(ui.asana.draft).length > 0;
  card.append(el("div", { class: "inline" },
    cfg.enabled
      ? [button("filled", "Save", () => asanaSave(), { disabled: !dirtyDraft, icon: "check" }),
         button("text", "Turn Asana off", () => asanaSave({ enabled: false }), { cls: "danger" })]
      : [button("filled", `Bring in these ${p.bringing}`, () => asanaSave({ enabled: true }), { icon: "check", disabled: !p.bringing, id: "asana-bring" }),
         button("outlined", "Save without turning on", () => asanaSave(), { disabled: !dirtyDraft })],
    dirtyDraft ? el("small", { class: "muted" }, "Not saved yet: the counts above show what these settings would do.") : null));
  return card;
}

function moveStream(live, pos, dir) {
  const ids = live.map((s) => s.id);
  [ids[pos], ids[pos + dir]] = [ids[pos + dir], ids[pos]];
  act("POST", "api/streams/order", { ids });
}

async function showArchive() {
  const list = await api("GET", "api/archive");
  $("#more-list").replaceChildren(el("h3", {}, "Archived tasks"),
    list.length ? el("ul", { class: "list" }, list.map((i) => el("li", { class: "item" },
      el("span", { class: "rail-bar" }), el("span"), el("div", { class: "body" }, el("div", { class: "headline" }, i.title)),
      button("text", "Restore", () => act("POST", `api/items/${i.id}/reopen`, undefined, `Restored ${i.title}`).then(showArchive)))))
      : el("p", { class: "empty" }, "Nothing archived."));
}

const ACTIVITY = {
  created: "Added", changed: "Changed", completed: "Completed", restored: "Restored", archived: "Archived",
  deleted: "Deleted", undone: "Undid", markers: "Marked", moved: "Reordered", baseline: "Found on a list",
  appeared: "New on a list", left: "Left its list", back: "Back on its list", linked: "Linked to its list",
  source_changed: "Changed in Home Assistant", reminded: "Reminded", context: "Switched context",
  settings_changed: "Changed settings", stream_created: "Added a stream", stream_changed: "Changed a stream",
};
async function showActivity() {
  const list = await api("GET", "api/activity");
  $("#more-list").replaceChildren(el("h3", {}, "Recent activity"), el("ul", { class: "log" }, list.map((a) => el("li", {},
    el("time", {}, new Date(a.at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })),
    `${ACTIVITY[a.kind] || a.kind}${a.title ? `: ${a.title}` : ""}${a.kind === "context" ? `: ${label(a.data.choice)}` : ""}`))));
}

/* ================= guided setup ================= */

/* A step-by-step window. steps: [{ title, body(ctx) -> Node, next?: async (ctx) => true to go on,
   nextLabel?, canNext?(ctx) }]. ctx carries answers between steps; ctx.go(n) jumps to a step. */
function wizard(title, steps, ctx = {}, start = 0) {
  const dlg = $("#wizard");
  let at = start;
  let drawnAt = -1;
  ctx.go = (n) => { at = n; draw(); };
  ctx.redraw = () => draw();
  ctx.close = () => { dlg.close(); render(); };
  function draw() {
    const step = steps[at];
    const stepper = el("ol", { class: "stepper", "aria-label": "Steps" }, steps.map((s, n) => el("li", {
      class: n < at ? "done" : n === at ? "now" : "", "aria-current": n === at ? "step" : null,
    }, el("span", { class: "num" }, n < at ? icon("check") : String(n + 1)), el("span", { class: "name" }, s.title))));
    const body = el("div", { class: "wizard-body" }, el("h3", { class: "step-title" }, step.title), step.body(ctx));
    const nextOk = step.canNext ? step.canNext(ctx) : true;
    const last = at === steps.length - 1;
    const foot = el("div", { class: "wizard-foot" },
      at > 0 && !step.noBack ? button("text", "Back", () => { at -= 1; draw(); }, { icon: "arrow_back" }) : el("span"),
      el("span", { class: "spacer" }),
      step.hideNext ? null : button("filled", step.nextLabel || (last ? "Done" : "Next"), async (e) => {
        const b = e.currentTarget;
        b.disabled = true;
        try {
          const go = step.next ? await step.next(ctx) : true;
          if (go === false) { b.disabled = false; return; }
          if (last) ctx.close(); else { at += 1; draw(); }
        } catch (err) { b.disabled = false; ctx.error = err.message; draw(); }
      }, { disabled: !nextOk }));
    const prev = dlg.querySelector(".wizard-body");
    const keep = prev && drawnAt === at ? prev.scrollTop : 0;
    dlg.replaceChildren(
      el("div", { class: "wizard-head" }, el("h2", { id: "wizard-title" }, title), iconButton("close", "Close", () => ctx.close())),
      stepper, body, foot);
    body.scrollTop = keep;
    drawnAt = at;
    const focus = body.querySelector("[autofocus]");
    if (focus) setTimeout(() => focus.focus(), 0);
  }
  draw();
  if (!dlg.open) dlg.showModal();
}

function note(text, kind = "") {
  return el("p", { class: `note ${kind}` }, kind === "error" ? icon("error") : kind === "ok" ? icon("check_circle_fill") : icon("help"), el("span", {}, text));
}
function stepsList(...items) { return stepsFrom(1, ...items); }
function stepsFrom(start, ...items) { return el("ol", { class: "mini-steps", start: String(start) }, items.map((i) => el("li", {}, ...[].concat(i)))); }
function linkButton(text, href) {
  return el("a", { class: "btn tonal state", href, target: "_blank", rel: "noopener" }, icon("open_in_new"), text);
}

/* ----- Gmail: your own Google script ----- */

function gmailWizard(startAt = 0) {
  const ctx = { copied: false, url: S.settings.gmail_bridge_url || "" };
  const fixStep = (msg) => /different key/i.test(msg) ? 0 : /Anyone|sign-in|deploy|permission/i.test(msg) ? 2 : 3;
  const steps = [
    { title: "Copy the script", nextLabel: "I've copied it", body: (c) => {
      const box = el("textarea", { class: "script-box", readonly: true, rows: "7", hidden: !c.showScript, "aria-label": "Gmail script" });
      if (c.script) box.value = c.script;
      return el("div", {},
        el("p", {}, "Stimworld writes a small script for your Google account. It runs as you, inside Google, and only reads your starred emails' subject, sender and date, and stars, unstars or archives them. No password, and nothing in Home Assistant is opened to the internet."),
        el("div", { class: "inline" }, button("filled", c.copied ? "Copied" : "Copy script", async () => {
          const { script } = await api("GET", "api/email/bridge-script");
          c.script = script;
          try { await navigator.clipboard.writeText(script); c.copied = true; c.showScript = false; }
          catch { c.showScript = true; c.copied = true; }  // the panel can't reach the clipboard: copy by hand
          c.redraw();
          if (c.showScript) { const t = $("#wizard .script-box"); t.focus(); t.select(); }
        }, { icon: c.copied ? "check" : "content_copy" })),
        c.showScript ? note("Your browser blocked copying here. The script is selected below: press Ctrl+C (or ⌘C) to copy it.") : null,
        box,
        c.error && fixStep(c.error) === 0 ? note(c.error, "error") : null);
    } },
    { title: "Paste it into Google", nextLabel: "Done, it's saved", body: () => el("div", {},
      el("div", { class: "inline" }, linkButton("Open Google Apps Script", "https://script.google.com/create")),
      stepsList(
        "Check you're signed in to the Gmail account you want: its picture is at the top right.",
        "Click in the code, select everything (Ctrl+A or ⌘A) and paste the script over it.",
        ["Click ", el("b", {}, "Untitled project"), " at the top and call it ", el("b", {}, "Stimworld"), "."],
        ["Save: the disk icon, or Ctrl+S."])) },
    { title: "Publish it", nextLabel: "It's deployed", body: (c) => el("div", {},
      stepsList(
        ["In the script, click the blue ", el("b", {}, "Deploy"), " button, then ", el("b", {}, "New deployment"), "."],
        ["Next to ", el("b", {}, "Select type"), ", click the gear and choose ", el("b", {}, "Web app"), ". Set these two:"]),
      el("div", { class: "mock" },
        el("div", { class: "mock-row" }, el("span", {}, "Execute as"), el("b", { class: "hl" }, "Me")),
        el("div", { class: "mock-row" }, el("span", {}, "Who has access"), el("b", { class: "hl" }, "Anyone"))),
      stepsFrom(3,
        ["Click ", el("b", {}, "Deploy"), ", then ", el("b", {}, "Authorise access"), " and pick your account."],
        ["Google says it hasn't verified the app, because it's your own script. Click ", el("b", {}, "Advanced"), ", then ", el("b", {}, "Go to Stimworld (unsafe)"), ", then ", el("b", {}, "Allow"), "."],
        ["If Google didn't ask, pick ", el("b", {}, "authorize"), " in the menu next to ", el("b", {}, "Run"), " at the top, press ", el("b", {}, "Run"), " and allow access the same way."]),
      note("\"Anyone\" only lets Stimworld reach the script. It answers nothing without the key Stimworld wrote into it, and that key is unique to your Home Assistant."),
      c.error && fixStep(c.error) === 2 ? note(c.error, "error") : null) },
    { title: "Connect", hideNext: true, body: (c) => {
      const input = el("input", { type: "url", value: c.url, placeholder: " ", autofocus: true });
      const check = async () => {
        c.url = input.value.trim();
        if (!c.url) return;
        c.checking = true; c.error = null; c.redraw();
        try {
          await api("PATCH", "api/settings", { gmail_bridge_url: c.url });
          const data = await api("GET", "api/state");
          setState(data);
          const g = (data.email_status || {}).gmail || {};
          if (g.ok === false) throw new Error(g.error);
          c.done = g;
        } catch (err) { c.error = err.message; }
        c.checking = false; c.redraw();
      };
      input.addEventListener("paste", () => setTimeout(check, 50));
      if (c.done) {
        return el("div", {},
          note(`Connected as ${c.done.account || "you"}. ${c.done.starred || 0} starred ${c.done.starred === 1 ? "email" : "emails"} found.`, "ok"),
          el("div", { class: "grid2" }, outlined("Starred email goes to", select(S.streams.filter((x) => !x.archived).map((x) => [x.key, `${x.name} (${label(x.context)})`]),
            S.settings.email_stream.gmail, (v) => saveSettings({ email_stream: { gmail: v } })))),
          switchRow("Completing a task archives the email too", S.settings.email_done_archive, (v) => saveSettings({ email_done_archive: v })),
          el("p", { class: "muted" }, "From now on, star an email in Gmail and it shows up here within a few minutes."),
          el("div", { class: "inline end" }, button("filled", "Done", () => c.close(), { icon: "check" })));
      }
      const back = c.error ? fixStep(c.error) : null;
      return el("div", {},
        el("p", {}, "When it's deployed, Google shows a ", el("b", {}, "Web app"), " URL ending in /exec. Copy it and paste it here. Stimworld checks it straight away."),
        outlined("Web app URL", input),
        c.checking ? el("p", { class: "muted" }, "Checking with your script…") : null,
        c.error ? note(c.error, "error") : null,
        el("div", { class: "inline end" },
          c.error && back !== 3 ? button("text", `Go back to step ${back + 1}`, () => c.go(back)) : null,
          button("filled", "Connect", check, { disabled: c.checking })));
    } },
  ];
  wizard("Connect Gmail", steps, ctx, startAt);
}

/* ----- Asana: token, fields, slice, where they go ----- */

function asanaWizard(startAt = 0) {
  const st = S.asana_status || {};
  const ctx = { cfg: {}, preview: null };
  const loadPreview = async (c) => {
    c.preview = await api("POST", "api/asana/preview", c.cfg);
    if (!c.seeded) {  // start from what your own data suggests
      const sug = c.preview.suggest || {};
      const cur = c.preview.config;
      c.suggested = !cur.rules.length && (sug.rules || []).length;
      c.cfg = {
        rules: cur.rules.length ? cur.rules : (sug.rules || []), all_open: cur.all_open,
        modified_days: cur.modified_days, due_days: cur.due_days, default_stream: cur.default_stream,
      };
      c.seeded = true;
      c.preview = await api("POST", "api/asana/preview", c.cfg);
    }
  };
  const refresh = (c) => { clearTimeout(c.t); c.t = setTimeout(async () => { await loadPreview(c); c.redraw(); }, 200); };
  const steps = [
    { title: "Make a token", nextLabel: "I've copied it", body: () => el("div", {},
      el("p", {}, "A personal access token lets Stimworld read the tasks assigned to you and tick them off. It's kept in your Home Assistant, never anywhere else, and you can revoke it in Asana at any time."),
      el("div", { class: "inline" }, linkButton("Open Asana's developer console", "https://app.asana.com/0/my-apps")),
      stepsList(
        ["Click ", el("b", {}, "Create new token"), "."],
        ["Call it ", el("b", {}, "Stimworld"), ", tick the agreement and click ", el("b", {}, "Create token"), "."],
        ["Click ", el("b", {}, "Copy"), ". Asana only shows it once."])) },
    { title: "Paste it", nextLabel: "Connect", canNext: (c) => !!(c.token || st.configured), body: (c) => {
      if (st.configured && !c.replacing) {
        return el("div", {}, note(`Already connected${st.user ? ` as ${st.user}` : ""}: ${st.cached || 0} open tasks assigned to you.`, "ok"),
          st.token_source === "config" ? el("p", { class: "muted" }, "The token is set in Home Assistant's app Configuration.") :
            button("text", "Use a different token", () => { c.replacing = true; c.redraw(); }));
      }
      const input = el("input", { type: "password", value: c.token || "", autocomplete: "off", placeholder: " ", autofocus: true,
        oninput: (e) => { c.token = e.target.value.trim(); const nb = $("#wizard .wizard-foot .btn.filled"); if (nb) nb.disabled = !c.token; } });
      return el("div", {}, outlined("Personal access token", input), c.error ? note(c.error, "error") : null);
    }, next: async (c) => {
      if (st.configured && !c.replacing) { await loadPreview(c); return true; }
      c.error = null;
      const data = await api("POST", "api/asana/token", { token: c.token });
      setState(data);
      c.me = data.asana_me;
      await loadPreview(c);
      return true;
    } },
    { title: "Your fields", body: (c) => {
      const p = c.preview;
      return el("div", {},
        c.me ? note(`Hi ${c.me.name}. Stimworld has read ${p.open} open tasks assigned to you.`, "ok") : null,
        el("p", {}, "Which fields do you use to decide what to work on? Tick as many as you like. The first sorts your tasks and the next settles ties, so put the one that matters most at the top."),
        c.suggested ? el("p", { class: "suggested" }, "Suggested from your own tasks: change anything.") : null,
        rulesEditor(c.cfg.rules, p.fields, (next) => { c.cfg.rules = next; c.redraw(); refresh(c); }),
        el("div", { class: "preview mini", "aria-live": "polite" }, el("b", {}, `${p.bringing}`), ` of ${p.open} open tasks would come in.`));
    } },
    { title: "What comes in", body: (c) => {
      const p = c.preview;
      const num = (key, text) => outlined(text, el("input", { type: "number", value: c.cfg[key] ?? "", placeholder: " ",
        onchange: (e) => { c.cfg[key] = e.target.value === "" ? null : Number(e.target.value); refresh(c); } }), "dense");
      return el("div", {},
        el("p", {}, "Choose a slice of your Asana, what you'd look at this week, or everything that's open."),
        seg([["slice", "A slice"], ["all", "All my open tasks"]], c.cfg.all_open ? "all" : "slice", (v) => { c.cfg.all_open = v === "all"; c.redraw(); refresh(c); }),
        el("p", { class: "muted" }, c.cfg.all_open ? "Every open task assigned to you, apart from any a field says Never to, in your fields' order. Up to 150, which you can raise in Settings."
          : "Besides your fields, these bring tasks in too (unless a field says Never)."),
        c.cfg.all_open ? null : el("div", { class: "grid2" },
          num("modified_days", "Changed in the last (days)"),
          num("due_days", "Due in the next (days)")),
        previewBlock(p));
    } },
    { title: "Bring them in", body: (c) => {
      const p = c.preview;
      const marked = c.cfg.rules.filter((r) => r.on).flatMap((r) => Object.entries(r.markers || {}));
      return el("div", {},
        el("div", { class: "preview" }, el("div", { class: "big" }, `${p.bringing}`, el("span", {}, " tasks will come in")),
          p.subtasks_inside ? el("p", {}, `with ${p.subtasks_inside} subtasks inside them`) : null),
        outlined("They go to", select(S.streams.filter((x) => !x.archived && x.context === "work").map((x) => [x.key, x.name]),
          c.cfg.default_stream || "projects", (v) => { c.cfg.default_stream = v; })),
        marked.length ? el("p", { class: "muted" }, `Shown as markers: ${marked.map(([k, v]) => `${k} → ${MARKER_NAMES.find(([m]) => m === v)[1]}`).join(", ")}.`) : null,
        el("p", { class: "muted" }, "Completing a task here completes it in Asana. Deleting one only hides it here. You can change any of this later in Settings → Asana."));
    }, nextLabel: "Bring them in", next: async (c) => {
      await act("PATCH", "api/settings", { asana: { ...c.cfg, enabled: true } }, `Asana is on: ${c.preview.bringing} tasks coming in`);
      ui.asana.preview = null;
      return true;
    } },
  ];
  if (startAt >= 2) {  // straight to the fields: read the preview first
    loadPreview(ctx).then(() => wizard("Connect Asana", steps, ctx, startAt)).catch((err) => toast(err.message, { error: true }));
    return;
  }
  wizard("Connect Asana", steps, ctx, startAt);
}

/* ----- the Connections overview and the Get set up checklist ----- */

function connectionRows() {
  const st = S.settings;
  const g = (S.email_status || {}).gmail || {};
  const a = S.asana_status || {};
  const lists = Object.entries(S.todo_status || {});
  const phones = (haOptions && haOptions.notify) || [];
  const phoneName = (n) => n.replace("notify.mobile_app_", "").replace("notify.", "").replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  const rows = [];
  rows.push({
    icon: "phone", name: "Phone notifications",
    state: st.notify_targets.length ? "ok" : "off",
    text: st.notify_targets.length ? `Sending to ${st.notify_targets.map(phoneName).join(", ")}` : phones.length ? `Found ${phones.map(phoneName).join(", ")}` : "No phone found yet",
    action: st.notify_targets.length ? button("text", "Send a test", () => act("POST", "api/notify-test", undefined, "Sent a test notification"))
      : phones.length ? button("tonal", `Use ${phoneName(phones[0])}`, () => saveSettings({ notify_targets: [phones[0]] }, "Notifications go to your phone now")) : null,
  });
  rows.push({
    icon: "checklist", name: "Home Assistant to-do lists",
    state: !lists.length ? "off" : lists.every(([, v]) => v.ok) ? "ok" : "bad",
    text: lists.length ? lists.map(([k, v]) => `${k}${v.ok ? "" : ": " + v.error}`).join(", ") : "No stream linked to a list",
    action: button("text", "Manage", () => scrollToCard("streams")),
  });
  rows.push({
    icon: "mail", name: "Gmail",
    state: !g.configured ? "off" : g.ok === false ? "bad" : "ok",
    text: !g.configured ? "Star an email and it becomes a task" : g.ok === false ? g.error : `Connected as ${g.account || "you"}, ${g.starred || 0} starred`,
    action: !g.configured ? button("filled", "Set up", () => gmailWizard()) : g.ok === false ? button("tonal", "Fix", () => gmailWizard(3)) : button("text", "Settings", () => scrollToCard("email")),
  });
  rows.push({
    icon: "task_alt", name: "Asana",
    state: !a.configured ? "off" : a.ok === false ? "bad" : a.enabled ? "ok" : "half",
    text: !a.configured ? "Your most important Asana tasks, here" : a.ok === false ? a.error
      : a.enabled ? `${S.items.filter((i) => i.source === "asana" && i.status === "open").length} tasks in, of ${a.cached || 0} open` : `Connected, nothing brought in yet`,
    action: !a.configured ? button("filled", "Set up", () => asanaWizard())
      : a.enabled ? button("text", "Fine-tune", () => scrollToCard("asana")) : button("tonal", "Choose what comes in", () => asanaWizard(2)),
  });
  rows.push({
    icon: "mail", name: "Outlook", state: "off", text: "Needs your work IT: see the options",
    action: button("text", "Options", () => wizard("Outlook", [{ title: "Your options", body: () => el("div", {},
      el("p", {}, "Work Microsoft 365 usually blocks the simple routes, so this depends on what your IT allows."),
      stepsList(
        [el("b", {}, "Microsoft 365 connector for Claude. "), "If IT lets you connect it, Claude can check your flagged email on a schedule and send it to Stimworld. It can't unflag emails."],
        [el("b", {}, "Ask IT for a Microsoft Graph app. "), "Gives the same two-way behaviour as Gmail."],
        [el("b", {}, "Power Automate premium. "), "A flow can send flagged email to Home Assistant's stimworld.import_email action."]),
      el("p", { class: "muted" }, "Ask Claude to set up whichever is possible."))}])),
  });
  return rows;
}

function connectionsCard() {
  const rows = connectionRows();
  const chipFor = { ok: ["Connected", "ok"], bad: ["Needs attention", "bad"], half: ["Not on yet", "half"], off: ["Not set up", "off"] };
  return el("section", { class: "card", id: "card-connections" }, el("h2", {}, "Connections"),
    el("ul", { class: "connections" }, rows.map((r) => el("li", {},
      el("span", { class: `conn-icon ${r.state}` }, icon(r.icon)),
      el("div", { class: "conn-body" }, el("div", { class: "conn-name" }, r.name, el("span", { class: `status-chip ${chipFor[r.state][1]}` }, chipFor[r.state][0])),
        el("div", { class: "conn-text" }, r.text)),
      r.action || el("span")))));
}

function scrollToCard(name) {
  ui.openCards.add(name);
  if (ui.view !== "settings") location.hash = "#/settings"; else render();
  setTimeout(() => {
    const card = document.getElementById(`card-${name}`);
    if (card) { card.scrollIntoView({ behavior: "smooth", block: "start" }); card.classList.add("flash"); setTimeout(() => card.classList.remove("flash"), 1600); }
  }, 80);
}

function setupCard() {
  const s = S.setup || {};
  if (s.dismissed) return null;
  const items = [
    ["phone", "Get notifications on your phone", s.phone, () => scrollToCard("connections")],
    ["lists", "Keep your Home Assistant to-do lists in step", s.lists, () => scrollToCard("streams")],
    ["gmail", "Turn starred Gmail into tasks", s.gmail, () => gmailWizard()],
    ["asana", "Bring in your most important Asana tasks", s.asana, () => (S.asana_status || {}).configured ? asanaWizard(2) : asanaWizard()],
    ["pomodoro", "Try a pomodoro", s.pomodoro, () => startTimer("pomodoro")],
  ];
  const done = items.filter((i) => i[2]).length;
  if (done === items.length) return null;
  return el("section", { class: "setup-card" },
    el("div", { class: "setup-head" }, el("h3", {}, "Get Stimworld set up"), el("span", { class: "muted" }, `${done} of ${items.length} done`),
      el("span", { class: "spacer" }), button("text", "Hide", () => act("POST", "api/setup/dismiss", {}, "Hidden. Settings → Connections has it all."))),
    el("ul", {}, items.map(([key, text, ok, go]) => el("li", { class: ok ? "done" : "" },
      icon(ok ? "check_circle_fill" : "radio_button_unchecked"), el("span", {}, text),
      ok ? null : button("text", key === "pomodoro" ? "Start one" : "Set up", go)))));
}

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

/* ================= connections ================= */
/* Tasks connect four ways: a subtask of a bigger task, a dependency (it can't start until another is
   done), leads to (a task or a calendar event it builds up to), or linked. A row shows one hint, the
   task sheet lists them all, and the map draws the web around one task, opening outwards on click. */
const CONN_GROUPS = [
  ["subtask", "Subtasks", "account_tree"],
  ["parent", "Subtask of", "account_tree"],
  ["depends_on", "Depends on", "hourglass_top"],
  ["blocks", "Needed before", "hourglass_top"],
  ["leads_to", "Leads to", "arrow_forward"],
  ["led_by", "Leading up to it", "arrow_forward"],
  ["linked", "Linked", "link"],
];
const CONN_VERB = { parent: "Subtask of", leads_to: "Leads to", led_by: "Comes after", blocks: "Needed before", depends_on: "Depended on", linked: "Linked to" };

function eventWhen(ev) {
  const name = dayName(ev.start.slice(0, 10));
  if (ev.all_day || ev.start.length <= 10) return name;
  return `${name} ${new Date(ev.start).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}
function upcomingEvent(c) { return c.kind === "leads_to" && c.event && c.event.start.slice(0, 10) >= todayIso(); }

/* The one line a row shows: what's holding it up, then subtask progress, then the event it leads to. */
function connectionHint(item) {
  const cs = item.connections || [];
  const theirs = (item.source_depends_on || []).filter((d) => !d.here && !d.completed && !d.unavailable);
  if (!cs.length && !theirs.length) return null;
  const blockers = cs.filter((c) => c.kind === "depends_on" && c.status === "open");
  const p = item.subtask_progress;
  const ev = cs.filter(upcomingEvent).sort((a, b) => (a.event.start < b.event.start ? -1 : 1))[0];
  let text, ic, used = 1;
  if (blockers.length && item.status === "open") { text = `Depends on ${blockers[0].title}`; ic = "hourglass_top"; }
  else if (theirs.length && item.status === "open") {
    text = `Depends on ${theirs[0].name}${theirs[0].assignee ? ` (${theirs[0].assignee})` : ""}`; ic = "hourglass_top";
  }
  else if (p) { text = `${p.done} of ${p.total} subtasks`; ic = "account_tree"; used = cs.filter((c) => c.kind === "subtask").length; }
  else if (ev) { text = `Leads to ${ev.event.title}, ${eventWhen(ev.event)}`; ic = "event"; }
  else if (item.status === "open" && cs.some((c) => c.kind === "depends_on")) {
    text = "Ready to start"; ic = "task_alt"; used = cs.filter((c) => c.kind === "depends_on").length;
  } else {
    const c = ["leads_to", "parent", "blocks", "linked", "led_by", "depends_on"].map((k) => cs.find((x) => x.kind === k)).find(Boolean) || cs[0];
    text = `${CONN_VERB[c.kind] || "Linked to"} ${c.event ? c.event.title : c.title}`;
    ic = c.kind === "linked" ? "link" : c.kind === "parent" ? "account_tree" : c.kind.includes("lead") ? "arrow_forward" : "hourglass_top";
  }
  const more = cs.length + theirs.length - used;
  return el("span", { class: "conn", title: "Connections: open the task to see them all" }, icon(ic), more > 0 ? `${text}, ${more} more` : text);
}

/* Completing a task: when it's the last open subtask, offer to complete the bigger task too. */
async function completeItem(item) {
  await act("POST", `api/items/${item.id}/complete`, undefined, `Completed ${item.title}`);
  const up = (item.connections || []).find((c) => c.kind === "parent");
  const parent = up && S.items.find((i) => i.id === up.other);
  if (parent && parent.status === "open" && parent.subtask_progress && parent.subtask_progress.done === parent.subtask_progress.total) {
    toast(`That was the last subtask of ${parent.title}`, { action: ["Complete it", () => act("POST", `api/items/${parent.id}/complete`, undefined, `Completed ${parent.title}`)] });
  }
}

/* A notes field from Asana (Notes / Next Steps, or the description): read here, and edited here
   straight into Asana. Its own Save, separate from the task's. */
function asanaNote(item, n) {
  const key = `${item.id}:${n.name}`;
  const box = el("div", { class: "src-notes" });
  const draw = () => {
    const editing = ui.noteEditing === key || !!(syncDrafts[item.id] || {})[`Asana:${n.name}`];
    if (!editing) {
      box.replaceChildren(
        el("div", { class: "src-head" }, el("span", { class: "label" }, n.name),
          n.text ? button("text", "Edit", () => { ui.noteEditing = key; draw(); }, { icon: "edit_note" }) : null),
        n.text ? el("p", {}, n.text)
          : button("text", `Add ${n.name}`, () => { ui.noteEditing = key; draw(); }, { icon: "add", cls: "src-add" }),
        n.text ? el("small", {}, "In Asana. Edits go to Asana when you sync.") : null);
      return;
    }
    const cancel = () => { setSyncDraft(item, "Asana", n.name, n.text, n.text); ui.noteEditing = null; draw(); };
    const ta = el("textarea", { rows: "4", maxlength: "4000",
      oninput: (e) => { setSyncDraft(item, "Asana", n.name, e.target.value, n.text); box.classList.toggle("pending", e.target.value !== n.text); },
      onkeydown: (e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cancel(); } } });
    const waiting = (syncDrafts[item.id] || {})[`Asana:${n.name}`];
    ta.value = waiting ? waiting.text : n.text;
    box.classList.toggle("pending", !!waiting);
    box.replaceChildren(outlined(el("span", { class: "sync-mark manual", title: "Goes to Asana when you press Sync to Asana (Ctrl+S)" }, n.name, el("span", { class: "app-tag" }, "Asana")), ta),
      el("div", { class: "src-actions" }, el("small", {}, "Waits for Sync to Asana (Ctrl+S)"), button("text", "Discard", cancel)));
    setTimeout(() => ta.focus(), 0);
  };
  draw();
  return box;
}

/* Asana dependencies on tasks that aren't in Stimworld: listed, with a link to Asana. */
function asanaOnly(item) {
  const ref = (kind, d) => ({ ...d, kind, asana: true, title: d.name, fieldStatus: d.status, status: d.completed ? "done" : "open" });
  return [...(item.source_depends_on || []).filter((d) => !d.here).map((d) => ref("depends_on", d)),
    ...(item.source_needed_for || []).filter((d) => !d.here).map((d) => ref("blocks", d))];
}
/* Someone else's task, in a line: who has it, when it's due, where it's at. */
function refLine(d) {
  if (d.unavailable) return "Not shared with you in Asana, or deleted";
  if (d.completed) return `Done${d.assignee ? `, by ${d.assignee}` : ""}`;
  return [d.assignee || "Not assigned", d.due ? `due ${dueText(d.due)}` : null, d.fieldStatus].filter(Boolean).join(", ");
}
function connectionsSection(item) {
  const cs = [...(item.connections || []), ...asanaOnly(item)];
  const wrap = el("div", { class: "group conns" },
    el("div", { class: "conns-head" }, el("span", { class: "label" }, "Connections"),
      button("text", "Show all", () => openOutline("task", item.id), { icon: "account_tree" }),
      button("text", "Make a thing", () => act("POST", `api/things/from-task/${item.id}`, undefined, `Added ${item.title} to the Blueprint, on the wish list`), { icon: "inventory_2" }),
      button("text", "Connect", () => openConnect(item), { icon: "add_link" })));
  if ((item.to_get || []).length) wrap.append(toGetList(item));
  wrap.append(otherConnections(item));
  const at = item.thing_id ? thingById(item.thing_id) : null;
  if (at) {
    wrap.append(el("div", { class: "sub" }, "At"), el("ul", { class: "conn-list" }, thingConnRow(at, thingPath(at.id).slice(0, -1).slice(-2).join(" › "),
      () => act("POST", `api/items/${item.id}/where`, { thing_id: null }, `${item.title} isn't at ${at.name} any more`))));
  }
  if (!cs.length) {
    if (!at) wrap.append(el("small", { class: "conn-help" }, "Put it at a place or thing, add subtasks, a dependency or what it leads to, or link it to another task. You can also drag one task onto another and hold."));
    return wrap;
  }
  for (const [kind, title, ic] of CONN_GROUPS) {
    const list = cs.filter((c) => c.kind === kind);
    if (!list.length) continue;
    const p = item.subtask_progress;
    wrap.append(el("div", { class: "sub" }, kind === "subtask" && p ? `${title}, ${p.done} of ${p.total} done` : title),
      el("ul", { class: "conn-list" }, list.map((c) => connRow(c, ic))));
    if (kind === "subtask") wrap.append(addSubtaskField(item));
  }
  return wrap;
}
/* A task's list of things (and tasks) to get: ticked off one by one. Nothing finishes the trip by itself. */
function toGetList(item) {
  const rows = item.to_get.map((e) => {
    const box = el("input", { type: "checkbox", "aria-label": `Got ${e.other.title}`,
      onchange: (ev) => act("PATCH", `api/connections/${e.connection}`, { ticked: ev.target.checked },
        ev.target.checked ? `Got ${e.other.title}` : `${e.other.title} is back on the list`).then(() => renderPanelForce()) });
    box.checked = !!e.ticked;
    return el("li", { class: e.ticked ? "done" : "" }, el("label", { class: "got" }, box,
      el("span", { class: "t" }, e.other.title, e.other.sub ? el("small", {}, e.other.sub) : null)),
      iconButton("close", `Take ${e.other.title} off the list`, () => act("DELETE", `api/connections/${e.connection}`, undefined, `${e.other.title} is off the list`)));
  });
  return el("div", { class: "to-get-wrap" }, el("div", { class: "sub" }, `To get, ${item.to_get.filter((e) => e.ticked).length} of ${item.to_get.length}`),
    el("ul", { class: "conn-list to-get" }, rows),
    item.all_got && item.status === "open" ? el("div", { class: "all-got" }, el("span", {}, "All got. Complete the trip?"),
      button("filled", "Complete the trip", () => completeItem(item), { icon: "check" })) : null);
}

/* Things and meetings connected to a task: read from the outline, filled in once it arrives. */
function otherConnections(item) {
  const box = el("div", { class: "other-conns" });
  api("GET", `api/outline/task/${item.id}`).then((data) => {
    if (!data) return;
    for (const g of data.groups) {
      const rows = g.rows.filter((r) => r.end.kind !== "task" && g.kind !== "get");
      if (!rows.length) continue;
      box.append(el("div", { class: "sub" }, g.label), el("ul", { class: "conn-list" }, rows.map((r) => el("li", {},
        icon(END_ICON[r.end.kind]),
        el("button", { type: "button", class: "t", onclick: () => openEnd(r.end) }, r.end.title, r.end.sub ? el("small", {}, r.end.sub) : null),
        r.connection ? iconButton("close", `Remove the connection to ${r.end.title}`, () => act("DELETE", `api/connections/${r.connection}`, undefined, "Connection removed")) : null))));
    }
  }).catch(() => {});
  return box;
}

function connRow(c, ic) {
  const done = c.status === "done" || c.status === "archived";
  if (c.asana) {  // someone else's task, read from Asana: tap to see more of it
    const open = ui.openRefs.has(c.gid);
    const toggle = () => { if (open) ui.openRefs.delete(c.gid); else ui.openRefs.add(c.gid); renderPanelForce(); };
    return el("li", { class: `ref${done ? " done" : ""}${open ? " open" : ""}`, "data-kind": c.kind },
      icon(done ? "check_circle_fill" : ic),
      el("button", { type: "button", class: "t", "aria-expanded": String(open), onclick: toggle },
        c.title, el("small", {}, refLine(c))),
      el("a", { class: "icon-btn state", href: c.link, target: "_blank", rel: "noopener", title: "Open in Asana", "aria-label": `Open ${c.title} in Asana` }, icon("open_in_new")),
      open ? el("div", { class: "ref-details" },
        c.project || c.parent ? el("p", {}, [c.parent ? `Part of ${c.parent}` : null, c.project ? `In ${c.project}` : null].filter(Boolean).join(". ")) : null,
        (c.notes || []).map((n) => el("div", { class: "ref-note" }, el("span", { class: "label" }, n.name), el("p", {}, n.text))),
        el("small", {}, `${c.assignee ? `${c.assignee}'s task` : "Nobody's task yet"}, read from Asana${c.modified_at ? `. Last changed there ${ago(c.modified_at)}` : ""}.`)) : null);
  }
  const lead = c.event ? icon("event")
    : el("button", { type: "button", class: "icon-btn state tick", "aria-label": done ? `Restore ${c.title}` : `Complete ${c.title}`,
      onclick: () => (done ? act("POST", `api/items/${c.other}/reopen`, undefined, `Restored ${c.title}`)
        : completeItem(S.items.find((i) => i.id === c.other) || { id: c.other, title: c.title })) },
    icon(done ? "check_circle_fill" : "radio_button_unchecked"));
  const name = c.event
    ? el("span", { class: "t" }, c.event.title, el("small", {}, `${eventWhen(c.event)}${c.event.lead_days ? `, planned ${c.event.lead_days} day${c.event.lead_days > 1 ? "s" : ""} before` : ""}`))
    : el("button", { type: "button", class: "t", title: "Open this task", onclick: () => openPanel(c.other) }, c.title,
      c.planned_day && !done ? el("small", {}, dayName(c.planned_day)) : null);
  return el("li", { class: done ? "done" : "", "data-kind": c.kind, title: ic === "hourglass_top" && !done && c.kind === "depends_on" ? "Waiting for this" : null }, lead, name,
    c.origin === "asana" ? el("span", { class: "from-asana", title: "In Asana too: changes here go to Asana" }, "Asana") : null,
    iconButton("close", `Remove the connection to ${c.event ? c.event.title : c.title}`, () => {
      if (c.origin === "asana" && !confirm(c.kind === "subtask" || c.kind === "parent"
        ? "Take it out of its parent task in Asana too? It stays in Asana as a task of its own."
        : "Remove this dependency in Asana too?")) return;
      act("DELETE", `api/links/${c.link}`, undefined, c.origin === "asana" ? "Removed here and in Asana" : "Connection removed");
    }));
}
function addSubtaskField(item) {
  const input = el("input", { placeholder: " ", maxlength: "300",
    onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); e.stopPropagation(); addSubtask(item, input.value).then(() => { input.value = ""; }); } } });
  return outlined("Add a subtask", input, "conn-add");
}
async function addSubtask(item, title) {
  title = (title || "").trim();
  if (!title) return;
  const made = await api("POST", "api/items", { title, streams: item.streams, primary_stream_id: item.primary_stream_id });
  await act("POST", "api/links", { kind: "subtask", item: made.item.id, target: item.id }, `Added ${title} as a subtask`);
}

/* ----- Connect: one search box for tasks, things and meetings, with how they're connected ----- */
const END_ICON = { task: "radio_button_unchecked", thing: "inventory_2", meeting: "event" };
/* The kinds offered from each kind of end: [choice, label, kind sent, which way round]. */
const CONNECT_CHOICES = {
  task: [["connected", "Connected", "connected"], ["subtasks", "Add a subtask", "subtask", "b"], ["parent", "Part of", "subtask"],
    ["dependency", "Waiting on", "dependency"], ["get", "To get", "get"], ["get_on", "Get on", "get", "b"],
    ["where", "Where", "where"], ["leads_to", "Leads to", "leads_to"]],
  thing: [["connected", "Connected", "connected"], ["get_on", "Get on", "get", "b"], ["here", "Here", "where", "b"],
    ["needed_for", "Needed for", "dependency", "b"], ["connects_via", "Connects via", "connects_via"],
    ["member_of", "Member of", "member_of"], ["lent_to", "Lent to", "lent_to"]],
  meeting: [["connected", "Connected", "connected"], ["where", "Where", "where"], ["led_by", "Led to by", "leads_to", "b"],
    ["needed_for", "Needed for", "dependency", "b"]],
};
const CHOICE_HELP = {
  connected: "They belong together, nothing more.", subtasks: "It's part of this one.", parent: "This is part of a bigger task.",
  dependency: "This waits until that's done. A task clears it when it's done; for a thing or meeting, clear it yourself.",
  get: "Add it to this task's list to get.", get_on: "Put it on a trip's list to get: choose the trip, or make a new one.",
  where: "Where it happens.", here: "A task that happens here.", leads_to: "It builds up to that. Leading to a meeting plans it before the day.",
  needed_for: "A task that waits on it.", connects_via: "It connects through that (a bulb through a hub).",
  member_of: "Part of a group.", lent_to: "Lent to someone.", led_by: "A task that builds up to it.",
};
function connectDialog() { return $("#connect"); }
function closeConnect() { const d = connectDialog(); if (d.open) d.close(); }

/* From a task's panel: the old entry point, now the one box. */
function openConnect(item, choice = "connected") {
  openConnectEnd({ kind: "task", id: item.id, title: item.title }, choice === "subtask" ? "subtasks" : choice);
}

function openConnectEnd(from, choice = "connected", then = null) {
  const dlg = connectDialog();
  const choices = CONNECT_CHOICES[from.kind];
  const st = { choice: choices.some((c) => c[0] === choice) ? choice : "connected", q: "", found: { results: [], create: [] }, seq: 0 };
  const list = el("ul", { class: "pick-list", "aria-label": "Tasks, things and meetings" });
  const fill = () => {
    const rows = [];
    for (const r of st.found.results) {
      rows.push(el("li", {}, el("button", { type: "button", class: "state", onclick: () => pick({ kind: r.kind, id: r.id }, r.title) },
        icon(END_ICON[r.kind]), el("span", { class: "t" }, r.title, r.sub ? el("small", {}, r.sub) : null))));
    }
    for (const c of st.found.create) {
      const text = c.new === "thing" ? `New thing “${c.title}” (wish list)` : `New ${c.new} “${c.title}”`;
      rows.push(el("li", {}, el("button", { type: "button", class: "state new", onclick: () => pick({ new: c.new, title: c.title }, c.title) },
        icon("add"), el("span", { class: "t" }, text))));
    }
    if (!rows.length) rows.push(el("li", { class: "empty" }, st.q.trim() ? "Nothing matches." : "Type to search."));
    list.replaceChildren(...rows);
  };
  const look = async () => {
    const mine = ++st.seq;
    const found = await api("GET", `api/connect/search?from=${from.kind}:${from.id}&q=${encodeURIComponent(st.q)}`);
    if (mine === st.seq && found) { st.found = found; fill(); }
  };
  let timer = null;
  const pick = async (other, title) => {
    const [, label, kind, way] = choices.find((c) => c[0] === st.choice);
    const me = { kind: from.kind, id: from.id };
    const body = way === "b" ? { kind, a: other, b: me } : { kind, a: me, b: other };
    const out = await act("POST", "api/connections", body, `${label}: ${title}`);
    if (out) { closeConnect(); if (then) then(out); }
  };
  const search = el("input", { type: "search", placeholder: " ", "aria-label": "Search tasks, things and meetings", value: "",
    oninput: (e) => { st.q = e.target.value; clearTimeout(timer); timer = setTimeout(look, 150); },
    onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); const b = list.querySelector("button"); if (b) b.click(); } } });
  const help = el("p", { class: "conn-explain" }, CHOICE_HELP[st.choice]);
  const kinds = el("div", { class: "chips conn-kinds", role: "group", "aria-label": "How they're connected" });
  const drawKinds = () => kinds.replaceChildren(...choices.map(([v, text]) => chip(text, { pressed: st.choice === v,
    onclick: () => { st.choice = v; help.textContent = CHOICE_HELP[v]; drawKinds(); search.focus(); } })));
  drawKinds();
  dlg.replaceChildren(el("div", { class: "wizard-head" }, el("h2", { id: "connect-title" }, `Connect ${from.title}`), iconButton("close", "Close", closeConnect)),
    el("div", { class: "wizard-body" }, kinds, help, outlined("Search tasks, things and meetings", search), list));
  fill();
  look();
  if (!dlg.open) dlg.showModal();
  setTimeout(() => search.focus(), 0);
}

/* Make the connection the dialog (or a drag) chose. pick: { target, title } a task, { event } an event,
   or { title, create: true } a new task. */
async function linkTo(item, st, pick) {
  let target = pick.target;
  let title = pick.title;
  if (pick.create) {
    const made = await api("POST", "api/items", { title, streams: item.streams, primary_stream_id: item.primary_stream_id });
    target = made.item.id;
  }
  const body = pick.event ? { kind: "leads_to", item: item.id, event: { id: pick.event.id, title: pick.event.title, start: pick.event.start, all_day: pick.event.all_day }, lead_days: st.lead }
    : st.kind === "subtask" ? { kind: "subtask", item: target, target: item.id }
    : st.kind === "parent" ? { kind: "subtask", item: item.id, target }
    : { kind: st.kind, item: item.id, target };
  const name = pick.event ? pick.event.title : title;
  const said = { subtask: `${name} is a subtask of ${item.title}`, parent: `${item.title} is a subtask of ${name}`,
    dependency: `${item.title} depends on ${name}`, leads_to: `${item.title} leads to ${name}`, linked: `Linked ${item.title} and ${name}` }[st.kind];
  await act("POST", "api/links", body, said);
  closeConnect();
}

/* Dropping a task onto another after holding: ask how they're connected. */
function openConnectChoice(item, other) {
  const dlg = connectDialog();
  const pickKind = (kind, swap) => {
    const a = swap ? other : item;
    const b = swap ? item : other;
    linkTo(a, { kind, lead: 1 }, { target: b.id, title: b.title });
  };
  const opt = (text, ic, fn) => el("li", {}, el("button", { type: "button", class: "state", onclick: fn }, icon(ic), el("span", { class: "t" }, text)));
  dlg.replaceChildren(
    el("div", { class: "wizard-head" }, el("h2", { id: "connect-title" }, "Connect these tasks"), iconButton("close", "Close", closeConnect)),
    el("div", { class: "wizard-body" }, el("ul", { class: "pick-list choices" },
      opt(`${item.title} is a subtask of ${other.title}`, "account_tree", () => pickKind("parent")),
      opt(`${other.title} is a subtask of ${item.title}`, "account_tree", () => pickKind("parent", true)),
      opt(`${item.title} depends on ${other.title}`, "hourglass_top", () => pickKind("dependency")),
      opt(`${item.title} leads to ${other.title}`, "arrow_forward", () => pickKind("leads_to")),
      opt(`Link them`, "link", () => pickKind("linked")))));
  if (!dlg.open) dlg.showModal();
}

/* ----- the outline: what's inside something and what it connects to, a level at a time ----- */
function openEnd(end) {
  closeConnect();
  if (end.kind === "task") openPanel(end.id);
  else if (end.kind === "thing") revealThing(end.id);
  else openMeeting(end.id);
}

async function openOutline(kind, id) {
  const dlg = connectDialog();
  const first = await api("GET", `api/outline/${kind}/${id}`);
  if (!first) return;
  const level = (data, path) => {
    const box = el("div", { class: "ol-level" });
    if (!data.groups.length) box.append(el("p", { class: "empty" }, "Nothing connected yet."));
    for (const g of data.groups) {
      const ul = el("ul", { class: "ol-rows" });
      for (const r of g.rows) {
        const key = `${r.end.kind}:${r.end.id}`;
        const li = el("li", { class: "ol-row" });
        const kids = el("div", { class: "ol-kids" });
        const name = el("button", { type: "button", class: "ol-name", onclick: () => openEnd(r.end) },
          icon(END_ICON[r.end.kind]), el("span", { class: "t" }, r.end.title,
            el("small", {}, [r.end.sub, r.shown_above ? "shown above" : r.inside ? `${r.inside} inside` : null].filter(Boolean).join(" · "))));
        let open = false;
        const toggle = r.shown_above || !r.inside ? el("span", { class: "ol-gap" })
          : el("button", { type: "button", class: "icon-btn state ol-toggle", "aria-expanded": "false", "aria-label": `Open ${r.end.title}`,
            onclick: async (e) => {
              const btn = e.currentTarget;
              open = !open;
              btn.setAttribute("aria-expanded", String(open));
              btn.setAttribute("aria-label", `${open ? "Close" : "Open"} ${r.end.title}`);
              btn.replaceChildren(icon(open ? "expand_more" : "chevron_right"));
              if (!open) { kids.replaceChildren(); return; }
              const here = path[path.length - 1];
              const next = await api("GET", `api/outline/${r.end.kind}/${r.end.id}?from=${here}&seen=${[...path, key].join(",")}`);
              if (next && open) kids.replaceChildren(level(next, [...path, key]));
            } }, icon("chevron_right"));
        li.append(el("div", { class: "ol-line" }, toggle, name), kids);
        ul.append(li);
      }
      box.append(el("section", { class: "ol-group" }, el("h3", {}, `${g.label} (${g.count})`), ul));
    }
    return box;
  };
  const top = first.top;
  dlg.replaceChildren(
    el("div", { class: "wizard-head" }, el("h2", { id: "connect-title" }, top.title), iconButton("close", "Close", closeConnect)),
    el("div", { class: "wizard-body outline" },
      el("p", { class: "conn-explain" }, [top.sub, "Open a row to see what's connected to it."].filter(Boolean).join(" · ")),
      level(first, [`${kind}:${id}`])),
    el("div", { class: "wizard-foot" }, el("span", { class: "spacer" }),
      button("tonal", "Connect", () => openConnectEnd({ kind, id, title: top.title }, "connected", () => openOutline(kind, id)), { icon: "add_link" })));
  if (!dlg.open) dlg.showModal();
}

/* ----- meetings: remembered once something connects to them ----- */
async function openMeeting(id) {
  const dlg = connectDialog();
  const data = await api("GET", `api/meetings/${id}`);
  if (!data) return;
  const m = data.meeting;
  const every = !!m.series_key;
  dlg.replaceChildren(
    el("div", { class: "wizard-head" }, el("h2", { id: "connect-title" }, m.title), iconButton("close", "Close", closeConnect)),
    el("div", { class: "wizard-body" },
      el("p", { class: "conn-explain" }, [m.sub, every ? "Every one" : null].filter(Boolean).join(" · ")),
      data.suggestions.length ? el("section", { class: "ol-group" }, el("h3", {}, "Is this it?"),
        el("ul", { class: "pick-list" }, data.suggestions.map((ev) => el("li", {},
          el("button", { type: "button", class: "state", onclick: () => act("POST", `api/meetings/${id}/match`, { event_id: ev.id, every }, `${m.title} is ${ev.title}`).then(() => openMeeting(id)) },
            icon("event"), el("span", { class: "t" }, ev.title, el("small", {}, eventWhen(ev)))))))) : null,
      endConnections(data.connections, { kind: "meeting", id, title: m.title }, () => openMeeting(id))),
    el("div", { class: "wizard-foot" }, el("span", { class: "spacer" }),
      button("text", "Show all", () => openOutline("meeting", id), { icon: "account_tree" }),
      button("tonal", "Connect", () => openConnectEnd({ kind: "meeting", id, title: m.title }, "connected", () => openMeeting(id)), { icon: "add_link" })));
  if (!dlg.open) dlg.showModal();
}

/* A calendar event: what's connected to this occasion and to every one of it, and Connect for each. */
async function openEventMeeting(ev) {
  const dlg = connectDialog();
  const repeats = !!ev.series_meeting || ((S.agenda && S.agenda.events) || []).filter((e) => e.series === ev.series).length > 1;
  const lists = [];
  for (const [mid, label] of [[ev.meeting, "This one"], [ev.series_meeting, "Every one"]]) {
    if (!mid) continue;
    const data = await api("GET", `api/meetings/${mid}`);
    if (data && data.connections.length) lists.push(el("section", { class: "ol-group" }, el("h3", {}, label),
      endConnections(data.connections, { kind: "meeting", id: mid, title: ev.title }, () => openEventMeeting(ev))));
  }
  const connectTo = async (every) => {
    const out = await act("POST", "api/meetings", { event_id: ev.id, every });
    if (out && out.meeting) openConnectEnd({ kind: "meeting", id: out.meeting.id, title: ev.title }, "connected");
  };
  dlg.replaceChildren(
    el("div", { class: "wizard-head" }, el("h2", { id: "connect-title" }, ev.title), iconButton("close", "Close", closeConnect)),
    el("div", { class: "wizard-body" }, el("p", { class: "conn-explain" }, eventWhen(ev)),
      lists.length ? lists : el("p", { class: "empty" }, "Nothing connected to it yet.")),
    el("div", { class: "wizard-foot" }, el("span", { class: "spacer" }),
      repeats ? button("text", "Connect to this one", () => connectTo(false), { icon: "add_link" }) : null,
      button("tonal", repeats ? "Connect to every one" : "Connect", () => connectTo(repeats), { icon: "add_link" })));
  if (!dlg.open) dlg.showModal();
}

/* A short list of connections (from Connections.for_end), each opening its end, with a way to remove it. */
function endConnections(entries, from, after) {
  if (!entries.length) return el("p", { class: "empty" }, "Nothing connected yet.");
  return el("ul", { class: "conn-list" }, entries.map((e) => el("li", { "data-kind": e.kind },
    icon(END_ICON[e.other.kind]),
    el("button", { type: "button", class: "t", onclick: () => openEnd(e.other) }, e.other.title,
      el("small", {}, [e.label, e.other.sub].filter(Boolean).join(" · "))),
    iconButton("close", `Remove the connection to ${e.other.title}`, async () => {
      await act("DELETE", `api/connections/${e.id}`, undefined, "Connection removed");
      if (after) after();
    }))));
}


/* ================= command palette (Ctrl+K) =================
   One box for everything: find a task and open it, go to a view, switch Home or Work, start a
   pomodoro, plan the day, or add what you typed as a task. Arrow keys move, Enter runs. */
function paletteActions(q) {
  const t = S.timer;
  const acts = [
    ["Plan today", "schedule", () => { location.hash = "#/today"; openPlanner(); }, "plan day meetings time"],
    ["Go to Today", "today", () => { location.hash = "#/today"; }, "today"],
    ["Go to Week", "view_week", () => { location.hash = "#/week"; }, "week board"],
    ["Go to Streams", "view_kanban", () => { location.hash = "#/streams"; }, "streams board"],
    ["Go to Wall", "fullscreen", () => { location.hash = "#/display"; }, "wall display"],
    ["Go to Settings", "settings", () => { location.hash = "#/settings"; }, "settings"],
    ["Show Home", "home", () => act("POST", "api/context", { context: "home" }), "home context"],
    ["Show Work", "work", () => act("POST", "api/context", { context: "work" }), "work context"],
    ["Show Both", "join", () => act("POST", "api/context", { context: "both" }), "both context"],
    ["Back to auto Home or Work", "autorenew", () => act("POST", "api/context", { context: "auto" }), "auto context"],
    t.status === "idle" ? ["Start a pomodoro", "play_arrow", () => startTimer("pomodoro"), "pomodoro focus timer start"]
      : ["Stop the timer", "stop", () => act("POST", "api/timer/stop"), "stop timer pomodoro"],
    ["Dark or light", "dark_mode", () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"), "theme dark light"],
    ["Search and filter the list", "filter_list", () => { document.body.classList.add("tools-open"); ui.filtersOpen = true; render(); setTimeout(() => $("#search").focus(), 50); }, "search filter sort order"],
  ];
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  return acts.filter(([text, , , keys]) => words.every((w) => `${text} ${keys}`.toLowerCase().includes(w)));
}

function openPalette() {
  let dlg = $("#palette");
  if (!dlg) {
    dlg = el("dialog", { id: "palette", class: "palette", "aria-label": "Find a task or do something" });
    document.body.append(dlg);
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
  }
  if (dlg.open) { dlg.close(); return; }
  const st = { q: "", at: 0 };
  const input = el("input", { type: "search", placeholder: "Find a task, or type what to do", "aria-label": "Find a task or do something",
    autocomplete: "off", "aria-controls": "palette-list" });
  const list = el("ul", { id: "palette-list", role: "listbox" });
  let entries = [];
  const run = (entry) => { dlg.close(); entry.run(); };
  const draw = () => {
    const q = st.q.trim();
    const ql = q.toLowerCase();
    const tasks = q ? S.items.filter((i) => i.status === "open" && i.title.toLowerCase().includes(ql))
      .sort((a, b) => a.title.toLowerCase().indexOf(ql) - b.title.toLowerCase().indexOf(ql)).slice(0, 7) : [];
    entries = [
      ...tasks.map((i) => ({ text: i.title, sub: [...i.streams.map((sid) => (streamById(sid) || {}).name)].filter(Boolean).join(", "),
        ic: "radio_button_unchecked", run: () => openPanel(i.id) })),
      ...paletteActions(q).map(([text, ic, fn]) => ({ text, ic, run: fn })),
      ...(q ? [{ text: `Add “${q}” as a task`, ic: "add", run: () => act("POST", "api/quick-add", { text: q, context: quickContext() }, `Added ${q}`) }] : []),
    ];
    if (!q) entries = entries.slice(0, 8);
    st.at = Math.min(st.at, Math.max(entries.length - 1, 0));
    list.replaceChildren(...entries.map((x, n) => el("li", { role: "option", id: `pal-${n}`, "aria-selected": String(n === st.at),
      class: n === st.at ? "on" : "", onmousemove: () => { if (st.at !== n) { st.at = n; draw(); } }, onclick: () => run(x) },
    icon(x.ic), el("span", { class: "t" }, x.text, x.sub ? el("small", {}, x.sub) : null))));
    input.setAttribute("aria-activedescendant", entries.length ? `pal-${st.at}` : "");
    const on = list.querySelector(".on");
    if (on) on.scrollIntoView({ block: "nearest" });
  };
  input.addEventListener("input", () => { st.q = input.value; st.at = 0; draw(); });
  input.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); st.at = Math.min(st.at + 1, entries.length - 1); draw(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); st.at = Math.max(st.at - 1, 0); draw(); }
    else if (e.key === "Enter") { e.preventDefault(); if (entries[st.at]) run(entries[st.at]); }
    else if (e.key === "Escape") { e.preventDefault(); dlg.close(); }  // a search box would only clear itself
  });
  dlg.replaceChildren(el("div", { class: "pal-box" }, icon("search"), input),
    list, el("div", { class: "pal-foot" }, "↑ ↓ to move, Enter to choose, Esc to close"));
  draw();
  dlg.showModal();
  input.focus();
}

/* ================= planning the day =================
   Your day between meetings: the free gaps in your hours (work hours on a work day, 8 am to 9 pm
   otherwise), tasks dragged (or tapped, then tapped onto a time) into them, sized by their estimate.
   Estimates: one set here, else Asana's Estimated time, else its Effort, else a 30-minute guess. */
const PLAN_SNAP = 15;
const PLAN_GUESS = 30;

function minOf(hhmm) { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; }
function hhmmOf(m) { return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }
function timeLabel(m) { const d = new Date(2000, 0, 1, Math.floor(m / 60), m % 60); return hm(d); }

function estimateOf(item) {
  if (item.estimate) return { m: item.estimate, from: "set here" };
  if (item.source_estimate) return { m: item.source_estimate, from: `from ${item.source_estimate_from || "Asana"}` };
  return { m: PLAN_GUESS, from: "a guess", guess: true };
}

/* The day as minutes: its hours, its meetings, the tasks with a time, and what's free. */
function dayPlan(day = todayIso()) {
  const st = S.settings;
  const ctx = S.context.context;
  const workish = ctx !== "home" && isWorkDay(day);
  let from = workish ? minOf(st.work_start || "09:00") : 8 * 60;
  let to = workish ? minOf(st.work_end || "17:00") : 21 * 60;
  const startOfDay = new Date(`${day}T00:00:00`);
  const minute = (d) => Math.round((new Date(d) - startOfDay) / 60000);
  const meetings = todaysAgenda(day).list.filter((e) => !e.task && !e.all_day)
    .map((e) => ({ title: e.title, start: Math.max(0, minute(e.start)), end: Math.min(24 * 60, minute(e.end)), join: e.join, context: e.context }))
    .filter((e) => e.end > e.start);
  for (const e of meetings) { from = Math.min(from, e.start); to = Math.max(to, e.end); }
  const isToday = day === todayIso();
  const nowM = isToday ? minute(now()) : -1;
  const tasks = S.items.filter((i) => i.status === "open" && inContext(i) && i.planned_day === day && i.planned_time)
    .map((i) => { const e = estimateOf(i); const start = minOf(i.planned_time); return { item: i, start, end: start + e.m, est: e }; })
    .sort((a, b) => a.start - b.start);
  // free: the hours (from now, today) minus meetings
  const open = Math.max(from, isToday ? Math.ceil(nowM / 5) * 5 : from);
  const cut = (spans, blocks) => {
    let out = spans;
    for (const b of blocks) {
      out = out.flatMap(([a, z]) => (b.end <= a || b.start >= z ? [[a, z]] : [[a, b.start], [b.end, z]].filter(([x, y]) => y - x > 0)));
    }
    return out;
  };
  const freeSpans = cut(open < to ? [[open, to]] : [], meetings);
  const free = freeSpans.reduce((t, [a, z]) => t + z - a, 0);
  const plannedLeft = tasks.reduce((t, x) => t + Math.max(0, Math.min(x.end, to) - Math.max(x.start, open)), 0);
  const gaps = cut(freeSpans, tasks).filter(([a, z]) => z - a >= PLAN_SNAP);
  return { day, from, to, nowM, open, meetings, tasks, free, planned: plannedLeft, gaps, isToday };
}

function planSummary(p) {
  if (!p.free && !p.planned) return p.isToday && p.nowM >= p.to ? "Your hours are over for today." : "No free time in your hours.";
  const spare = p.free - p.planned;
  return `${mins(p.free)} free, ${p.planned ? `${mins(p.planned)} planned, ` : ""}${spare >= 0 ? `${mins(spare)} to spare` : `${mins(-spare)} more than fits`}`;
}

/* The tasks to fit in: planned for the day (or earlier, or in focus, or due by then) first, then the rest. */
function planCandidates(day) {
  const open = S.items.filter((i) => i.status === "open" && inContext(i) && !(i.planned_day === day && i.planned_time));
  const now_ = open.filter((i) => (i.planned_day && i.planned_day <= day) || i.focus || (i.due && dueDay(i.due) <= day));
  const rest = open.filter((i) => !now_.includes(i));
  return { now_, rest };
}

async function placeTask(day, item, minute) {
  await act("POST", "api/plan", { day, slots: [{ item: item.id, time: minute == null ? null : hhmmOf(minute) }] },
    minute == null ? `${item.title}: time taken off` : `${item.title} at ${timeLabel(minute)}`);
}

/* Fill the gaps, in order: each task planned for the day goes in the first gap it fits. */
function fillPlan(p, list) {
  const gaps = p.gaps.map(([a, z]) => [a, z]);
  const slots = [];
  for (const item of list) {
    const m = estimateOf(item).m;
    const g = gaps.find(([a, z]) => z - a >= m);
    if (!g) continue;
    const at = Math.ceil(g[0] / 5) * 5;
    if (g[1] - at < m) continue;
    slots.push({ item: item.id, time: hhmmOf(at) });
    g[0] = at + m;
  }
  return slots;
}

function openPlanner(day = todayIso()) {
  const dlg = connectDialog();
  ui.planDay = day;
  ui.planPick = null;  // a task tapped, waiting for a time
  dlg.classList.add("planner");
  dlg.addEventListener("close", () => { dlg.classList.remove("planner"); ui.planDay = null; }, { once: true });
  drawPlanner();
  if (!dlg.open) dlg.showModal();
}

/* Redraw the planner if it's open (after anything changes). */
function drawPlanner() {
  const dlg = connectDialog();
  const day = ui.planDay;
  if (!day) return;
  const p = dayPlan(day);
  const { now_, rest } = planCandidates(day);
  const PX = window.innerWidth < 600 ? 1.1 : 1.3;  // pixels a minute
  const top = Math.floor(p.from / 60) * 60;
  const bottom = Math.ceil(p.to / 60) * 60;
  const y = (m) => (m - top) * PX;
  const tl = el("div", { class: "pl-timeline", style: { height: `${(bottom - top) * PX}px` }, "aria-label": "Your day" });
  for (let h = top; h <= bottom; h += 60) tl.append(el("div", { class: "pl-hour", style: { top: `${y(h)}px` } }, el("span", {}, timeLabel(h))));
  tl.append(el("div", { class: "pl-hours", style: { top: `${y(p.from)}px`, height: `${(p.to - p.from) * PX}px` } }),
    el("div", { class: "pl-lanes", "aria-hidden": "true" }, el("span", {}, "Meetings"), el("span", {}, "Your tasks")));
  for (const [a, z] of p.gaps) {
    tl.append(el("button", { type: "button", class: "pl-gap", style: { top: `${y(a)}px`, height: `${(z - a) * PX}px` },
      "aria-label": `${mins(z - a)} free from ${timeLabel(a)}`, onclick: (e) => tapTimeline(e, a) },
    el("span", {}, `${mins(z - a)} free`)));
  }
  for (const e of p.meetings) {
    const short = (e.end - e.start) * PX < 34;  // too short for two lines: one line, name first
    tl.append(el("div", { class: `pl-ev ev-${e.context}${short ? " short" : ""}`, style: { top: `${y(e.start)}px`, height: `${Math.max((e.end - e.start) * PX, 18)}px` },
      title: `${e.title}, ${timeLabel(e.start)} to ${timeLabel(e.end)}` },
    el("b", {}, e.title), el("small", {}, short ? timeLabel(e.start) : `${timeLabel(e.start)} to ${timeLabel(e.end)}`)));
  }
  for (const t of p.tasks) {
    const clash = p.meetings.some((e) => e.start < t.end && e.end > t.start);
    const short = t.est.m * PX < 34;
    const b = el("div", { class: `pl-task${clash ? " clash" : ""}${short ? " short" : ""}${ui.planPick === t.item.id ? " picked" : ""}`, tabindex: "0",
      style: { top: `${y(t.start)}px`, height: `${Math.max(t.est.m * PX, 22)}px` }, "data-id": t.item.id,
      title: clash ? "Overlaps a meeting" : `${t.item.title}, ${mins(t.est.m)}` },
    el("b", {}, t.item.title), el("small", {}, `${timeLabel(t.start)}, ${mins(t.est.m)}${t.est.guess ? " (a guess)" : ""}${clash ? ". Overlaps a meeting" : ""}`),
    iconButton("close", `Take the time off ${t.item.title}`, (ev) => { ev.stopPropagation(); placeTask(day, t.item, null); }));
    b.addEventListener("pointerdown", (ev) => planDragStart(ev, t.item, "block"));
    b.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowUp" || ev.key === "ArrowDown") { ev.preventDefault(); placeTask(day, t.item, Math.max(0, t.start + (ev.key === "ArrowUp" ? -PLAN_SNAP : PLAN_SNAP))); }
      if (ev.key === "Delete" || ev.key === "Backspace") placeTask(day, t.item, null);
    });
    tl.append(b);
  }
  if (p.isToday && p.nowM >= top && p.nowM <= bottom) tl.append(el("div", { class: "pl-now", style: { top: `${y(p.nowM)}px` } }, el("span", {}, timeLabel(p.nowM))));
  tl.addEventListener("click", (e) => { if (e.target === tl || e.target.classList.contains("pl-hours") || e.target.closest(".pl-hour")) tapTimeline(e); });
  tl.dataset.top = top;
  tl.dataset.px = PX;

  const estPick = (item) => {
    const e = estimateOf(item);
    const choices = [15, 30, 45, 60, 90, 120, 180, 240];
    if (!choices.includes(e.m)) choices.push(e.m);
    return el("select", { class: "pl-est", "aria-label": `How long ${item.title} takes`, title: `Estimate: ${e.from}`,
      onclick: (ev) => ev.stopPropagation(), onpointerdown: (ev) => ev.stopPropagation(),
      onchange: (ev) => act("PATCH", `api/items/${item.id}`, { estimate: Number(ev.target.value) }, `${item.title}: about ${mins(Number(ev.target.value))}`) },
    choices.sort((a, b) => a - b).map((m) => el("option", { value: m, selected: m === e.m }, `${mins(m)}${m === e.m && e.guess ? "?" : ""}`)));
  };
  const card = (item) => {
    const li = el("li", { class: `pl-card${ui.planPick === item.id ? " picked" : ""}`, tabindex: "0", "data-id": item.id,
      "aria-pressed": String(ui.planPick === item.id),
      onkeydown: (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pickForPlan(item); } } },
    el("span", { class: "t" }, item.title, el("small", {}, [item.importance === "critical" ? "Critical" : item.importance === "high" ? "High" : null,
      item.due ? `Due ${dueText(item.due)}` : null, item.planned_day && item.planned_day < day ? "Carried over" : null].filter(Boolean).join(", "))),
    estPick(item));
    li.addEventListener("pointerdown", (ev) => planDragStart(ev, item, "list"));
    return li;
  };
  const more = !!ui.showAll.planMore;
  const slots = fillPlan(p, now_);
  const list = el("div", { class: "pl-list" },
    el("h3", {}, "To fit in"),
    now_.length ? el("ul", {}, now_.map(card)) : el("p", { class: "empty" }, "Nothing planned for the day without a time."),
    rest.length ? button("text", more ? "Fewer tasks" : `Other tasks (${rest.length})`, () => { ui.showAll.planMore = !more; drawPlanner(); }, { icon: more ? "expand_less" : "expand_more" }) : null,
    more ? el("ul", {}, rest.slice(0, 40).map(card)) : null,
    el("p", { class: "pl-help" }, ui.planPick ? "Now tap a time on the day." : "Drag a task onto your day, or tap it and then tap a time."));
  dlg.replaceChildren(
    el("div", { class: "wizard-head" }, el("h2", { id: "connect-title" }, day === todayIso() ? "Plan today" : `Plan ${dayName(day)}`), iconButton("close", "Close", closeConnect)),
    el("div", { class: "pl-summary", "aria-live": "polite" }, el("strong", {}, planSummary(p)),
      el("span", { class: "pl-actions" },
        slots.length ? button("tonal", `Fill the gaps (${slots.length})`, () => act("POST", "api/plan", { day, slots }, `Planned ${slots.length} task${slots.length > 1 ? "s" : ""}`), { icon: "bolt" }) : null,
        p.tasks.length ? button("text", "Clear the plan", () => act("POST", "api/plan", { day, slots: p.tasks.map((t) => ({ item: t.item.id, time: null })) }, "Plan cleared")) : null)),
    el("div", { class: "wizard-body pl-body" }, list, el("div", { class: "pl-day" }, tl)));
}

function pickForPlan(item) {
  ui.planPick = ui.planPick === item.id ? null : item.id;
  drawPlanner();
}

/* A tap on the day: the time under it, or the start of the gap tapped. */
function tapTimeline(e, at = null) {
  if (!ui.planPick) return;
  const item = S.items.find((i) => i.id === ui.planPick);
  if (!item) return;
  let minute = at;
  if (minute == null) {
    const tl = e.currentTarget.closest ? e.currentTarget.closest(".pl-timeline") || e.currentTarget : e.currentTarget;
    const r = tl.getBoundingClientRect();
    minute = Number(tl.dataset.top) + Math.round((e.clientY - r.top) / Number(tl.dataset.px) / PLAN_SNAP) * PLAN_SNAP;
  }
  ui.planPick = null;
  placeTask(ui.planDay, item, minute);
}

/* Dragging a task (from the list, or a block already on the day) to a time. A press without
   moving is a tap: it picks the task. */
function planDragStart(ev, item, from) {
  if (ev.button !== 0 || ev.target.closest("button, select, a")) return;
  const start = { x: ev.clientX, y: ev.clientY };
  let ghost = null;
  let preview = null;
  const tl = () => document.querySelector(".pl-timeline");
  const minuteAt = (y) => {
    const t = tl();
    const r = t.getBoundingClientRect();
    return Number(t.dataset.top) + Math.round((y - r.top) / Number(t.dataset.px) / PLAN_SNAP) * PLAN_SNAP;
  };
  const overTimeline = (x, y) => { const r = tl().getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const move = (e) => {
    if (!ghost && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
    e.preventDefault();
    if (!ghost) {
      ghost = el("div", { class: "pl-ghost" }, item.title);
      document.querySelector("#connect").append(ghost);
      preview = el("div", { class: "pl-task preview" });
      tl().append(preview);
    }
    ghost.style.left = `${e.clientX + 12}px`;
    ghost.style.top = `${e.clientY + 8}px`;
    if (overTimeline(e.clientX, e.clientY)) {
      const m = minuteAt(e.clientY - (from === "block" ? 0 : 0));
      const px = Number(tl().dataset.px);
      preview.style.display = "";
      preview.style.top = `${(m - Number(tl().dataset.top)) * px}px`;
      preview.style.height = `${estimateOf(item).m * px}px`;
      preview.textContent = `${timeLabel(m)}, ${mins(estimateOf(item).m)}`;
    } else if (preview) preview.style.display = "none";
  };
  const up = (e) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    if (!ghost) { if (from === "list") pickForPlan(item); return; }
    ghost.remove();
    if (preview) preview.remove();
    if (overTimeline(e.clientX, e.clientY)) placeTask(ui.planDay, item, minuteAt(e.clientY));
    else if (from === "block" && e.clientX < tl().getBoundingClientRect().left) placeTask(ui.planDay, item, null);  // back onto the list
  };
  window.addEventListener("pointermove", move, { passive: false });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}


/* ================= touch: swipe a task, or hold it to drag =================
   Swipe right to complete (or restore a done one), left to plan it. A short swipe springs back.
   Press and hold (still) to pick it up and drag it, as with the handle. Up and down scrolls. */
const SWIPE_FIRE = 0.33;  // of the row's width
const HOLD_MS = 450;

function touchRow(e, li, item) {
  if (drag || e.target.closest("button, a, input, select, textarea")) return;
  const s = { x: e.clientX, y: e.clientY, id: e.pointerId, mode: null, dx: 0 };
  const w = li.getBoundingClientRect().width;
  let bg = null;
  const cleanup = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
  };
  const hold = item.status === "open" ? setTimeout(() => {
    if (s.mode) return;
    if (ui.sort !== "mine") { toast("Choose My order to drag tasks into your own order"); return; }
    s.mode = "drag";
    cleanup();
    drag = { li, item, pointer: s.id, x: s.x, y: s.y, lastX: s.x, lastY: s.y, active: false, threshold: 0, touch: true };
    window.addEventListener("pointermove", dragMove);
    window.addEventListener("pointerup", dragEnd);
    window.addEventListener("pointercancel", dragCancel);
    window.addEventListener("keydown", dragKey, true);
    dragActivate();
    dragLayout();
    if (navigator.vibrate) navigator.vibrate(12);
  }, HOLD_MS) : null;
  const move = (ev) => {
    if (ev.pointerId !== s.id) return;
    const dx = ev.clientX - s.x;
    const dy = ev.clientY - s.y;
    if (!s.mode) {
      if (Math.hypot(dx, dy) < 10) return;
      clearTimeout(hold);
      if (Math.abs(dx) <= Math.abs(dy) * 1.3) { s.mode = "scroll"; cleanup(); return; }
      s.mode = "swipe";
      const r = li.getBoundingClientRect();
      bg = el("div", { class: "swipe-bg", "aria-hidden": "true",
        style: { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` } },
      el("span", { class: "l" }, icon(item.status === "done" ? "undo" : "check"), item.status === "done" ? "Restore" : "Complete"),
      el("span", { class: "r" }, "Plan", icon("schedule")));
      document.body.append(bg);
      li.classList.add("swiping");
    }
    if (s.mode !== "swipe") return;
    s.dx = item.status === "done" ? Math.max(0, dx) : dx;  // a done task only swipes right, to restore
    li.style.transform = `translateX(${s.dx}px)`;
    bg.classList.toggle("right", s.dx > 0);
    bg.classList.toggle("left", s.dx < 0);
    bg.classList.toggle("armed", Math.abs(s.dx) > w * SWIPE_FIRE);
  };
  const up = (ev) => {
    if (ev.pointerId !== s.id) return;
    clearTimeout(hold);
    cleanup();
    if (s.mode !== "swipe") return;
    li.dataset.dragged = "1";
    setTimeout(() => { delete li.dataset.dragged; }, 60);
    const fire = ev.type === "pointerup" && Math.abs(s.dx) > w * SWIPE_FIRE;
    const settle = (to, then) => {
      li.style.transition = "transform 0.18s var(--md-ease)";
      li.style.transform = to ? `translateX(${to}px)` : "";
      setTimeout(() => {
        li.style.transition = "";
        if (bg) bg.remove();
        li.classList.remove("swiping");
        if (then) then();
      }, 180);
    };
    if (fire && s.dx > 0) {
      settle(w, () => (item.status === "done"
        ? act("POST", `api/items/${item.id}/reopen`, undefined, `Restored ${item.title}`)
        : completeItem(item)).finally(() => { li.style.transform = ""; }));
    } else if (fire && s.dx < 0) {
      settle(0, () => openPlanMenu(item));
    } else settle(0);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}
// while a held task is being dragged, the finger moves it, not the page
document.addEventListener("touchmove", (e) => { if (drag && drag.active && drag.touch) e.preventDefault(); }, { passive: false });

/* Plan a task in a tap: a day, next week, a date, or a time today. */
function openPlanMenu(item) {
  const dlg = connectDialog();
  const set = (body, said) => { closeConnect(); act("PATCH", `api/items/${item.id}`, body, said); };
  const t = todayIso();
  const nextMonday = addDays(t, 7 - ((new Date(`${t}T12:00:00`).getDay() + 6) % 7));
  const opt = (text, sub, ic, fn) => el("li", {}, el("button", { type: "button", class: "state", onclick: fn }, icon(ic),
    el("span", { class: "t" }, text, sub ? el("small", {}, sub) : null)));
  const date = el("input", { type: "date", value: item.planned_day || "", "aria-label": "Pick a day",
    onchange: (e) => { if (e.target.value) set({ planned_day: e.target.value }, `${item.title}: ${dayName(e.target.value)}`); } });
  dlg.classList.add("plan-menu");
  dlg.addEventListener("close", () => dlg.classList.remove("plan-menu"), { once: true });
  dlg.replaceChildren(
    el("div", { class: "wizard-head" }, el("div", { class: "grab", "aria-hidden": "true" }),
      el("h2", { id: "connect-title" }, "When?", el("small", {}, item.title)), iconButton("close", "Close", closeConnect)),
    el("div", { class: "wizard-body" }, el("ul", { class: "pick-list choices" },
      opt("Today", null, "today", () => set({ planned_day: t }, `${item.title}: today`)),
      opt("At a time today", "Opens your day", "schedule", () => { closeConnect(); if (ui.view !== "today") location.hash = "#/today"; openPlanner(); ui.planPick = item.id; drawPlanner(); }),
      opt("Tomorrow", null, "event", () => set({ planned_day: addDays(t, 1) }, `${item.title}: tomorrow`)),
      opt("Next week", `Week of ${shortDate(nextMonday)}`, "view_week", () => set({ planned_week: nextMonday, planned_day: null }, `${item.title}: next week`)),
      item.planned_day || item.planned_week ? opt("No day", "Take it off the plan", "close", () => set({ planned_day: null, planned_week: null }, `${item.title}: no day`)) : null),
    outlined("Or pick a day", date)));
  if (!dlg.open) dlg.showModal();
}


/* On a phone the open task is a sheet from the bottom: half the screen to start, drag its top up
   for all of it, down to make it smaller or close it. Typing in it opens it fully. */
function sheetGestures(panel) {
  panel.addEventListener("focusin", (e) => {
    if (isPhone() && e.target.matches("input, textarea, select") && !ui.sheetFull) { ui.sheetFull = true; panel.classList.add("full"); }
  });
  panel.addEventListener("pointerdown", (e) => {
    if (!isPhone() || !e.target.closest(".head") || e.target.closest("button, a")) return;
    const y0 = e.clientY;
    const h0 = panel.getBoundingClientRect().height;
    panel.style.transition = "none";
    const move = (ev) => {
      const dy = ev.clientY - y0;
      panel.style.height = `${Math.max(120, Math.min(window.innerHeight, h0 - dy))}px`;
    };
    const up = (ev) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      panel.style.transition = "";
      panel.style.height = "";
      const dy = ev.clientY - y0;
      if (dy < -50) ui.sheetFull = true;
      else if (dy > 90 && ui.sheetFull && dy < h0 * 0.6) ui.sheetFull = false;
      else if (dy > 90) { closePanel(); return; }
      panel.classList.toggle("full", !!ui.sheetFull);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  });
}


/* Swipe across a day on a phone's Week for the day before or after. Tasks keep their own swipes. */
function daySwipe(col, days, day) {
  col.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" || e.target.closest("li.item, button, a, input")) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const up = (ev) => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const dx = ev.clientX - x0;
      if (ev.type !== "pointerup" || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(ev.clientY - y0) * 1.5) return;
      const next = days[days.indexOf(day) + (dx < 0 ? 1 : -1)];
      if (next) { ui.phoneDay = next; render(); }
      else { ui.weekStart = addDays(ui.weekStart || mondayOf(todayIso()), dx < 0 ? 7 : -7); ui.phoneDay = null; render(); }
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  });
}

/* ================= Blueprint: the home's places and things, as a tree ================= */

const THING_KINDS = {
  home: ["Home", "home"], floor: ["Floor", "layers"], room: ["Room", "meeting_room"], zone: ["Zone", "crop_free"],
  outside: ["Outside", "park"], place: ["Other place", "location_on"], person: ["Person", "person"],
  thing: ["Thing", "inventory_2"], plant: ["Plant", "potted_plant"], group: ["Group", "category"],
};
const THING_STATUS = { owned: "Owned", wishlist: "Wish list", sell: "To sell", lent: "Lent", gone: "Gone" };
const TIE_KINDS = { connects_via: ["Connects via", "Connected to it"], member_of: ["In group", "In this group"], lent_to: ["Lent to", "Has borrowed"] };
const DETAIL_LABELS = [
  ["width", "Width (cm)", "number"], ["depth", "Depth (cm)", "number"], ["height", "Height (cm)", "number"],
  ["supplier", "Supplier"], ["cost", "Cost ($)", "number"], ["purchase_date", "Bought", "date"], ["serial", "Serial number"],
  ["warranty_expiry", "Warranty until", "date"], ["link", "Link", "url"], ["entity_id", "Home Assistant entity"], ["map_room", "Room on the floor map"],
  ["botanical_name", "Botanical name"], ["placement", "Placement"], ["plant_type", "Type"], ["sun", "Sun"],
  ["plant_height", "Grows to (height)"], ["plant_width", "Grows to (width)"], ["spacing", "Spacing"], ["growth_speed", "Growth"],
  ["pruning", "Pruning"], ["fertiliser", "Fertiliser"], ["native", "Native to"], ["growth_habit", "Growth habit"], ["root_style", "Roots"],
  ["leaf_colour", "Leaf colour"], ["flower_colour", "Flower colour"], ["flower_type", "Flower type"], ["flower_season", "Flowers in"],
  ["berry_colour", "Berry colour"], ["berry_season", "Berries in"], ["tolerances", "Tolerates"], ["estimated_cost", "Estimated cost ($)", "number"],
  ["size_notes", "Measurements"], ["care_guide", "Care guide"], ["notes", "Notes"],
];
const PLANT_KEYS = ["botanical_name", "placement", "plant_type", "sun", "plant_height", "plant_width", "spacing", "pruning", "fertiliser", "growth_speed",
  "native", "growth_habit", "root_style", "leaf_colour", "flower_colour", "flower_type", "flower_season", "berry_colour", "berry_season", "tolerances", "care_guide"];

function reg() { return (S && S.register) || { things: [], ties: [] }; }
function thingById(id) { return reg().things.find((t) => t.id === id); }
function thingKids(id) {
  const order = (t) => (["home", "floor", "outside", "room", "zone", "place", "person"].includes(t.kind) ? 0 : 1);
  return reg().things.filter((t) => (t.parent_id || null) === (id || null) && t.id !== id)
    .sort((a, b) => order(a) - order(b) || a.sort_order - b.sort_order || a.name.localeCompare(b.name));
}
function thingPath(id) {
  const names = [];
  for (let t = thingById(id), n = 0; t && n < 20; t = thingById(t.parent_id), n++) names.unshift(t.name);
  return names;
}
function thingBelow(id) {  /* every place or thing inside it, at any depth */
  const out = new Set();
  const walk = (pid) => { for (const k of thingKids(pid)) if (!out.has(k.id)) { out.add(k.id); walk(k.id); } };
  walk(id);
  return out;
}
function tasksAt(id, deep) {
  const ids = deep ? new Set([id, ...thingBelow(id)]) : new Set([id]);
  for (const tie of reg().ties) if (tie.kind === "member_of" && tie.to_id === id) ids.add(tie.from_id);  // a group's members
  return S.items.filter((i) => i.thing_id && ids.has(i.thing_id));
}
function whereLabel(item) {
  const path = item.thing_id ? thingPath(item.thing_id) : [];
  return path.length ? path.slice(-2).join(" › ") : "";
}
/* every place and thing, in tree order, for a picker: [id, "  indented name"] */
function thingOptions(skip) {
  const out = [];
  const walk = (pid, depth) => {
    for (const t of thingKids(pid)) {
      if (skip && (t.id === skip)) continue;
      out.push([String(t.id), `${"\u2003".repeat(depth)}${t.name}${t.status !== "owned" ? ` (${THING_STATUS[t.status]})` : ""}`]);
      walk(t.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

function viewBlueprint() {
  ui.bpOpen = ui.bpOpen || {};
  if (!ui.bpMode) { try { ui.bpMode = localStorage.getItem("sw-bp-mode") || "tree"; } catch { ui.bpMode = "tree"; } }
  const things = reg().things;
  const q = (ui.bpFilter || "").trim().toLowerCase();
  let shown = null;  // with a search: the matches and the places they're in
  if (q) {
    shown = new Set();
    for (const t of things) {
      const d = t.details || {};
      if ([t.name, d.botanical_name, d.supplier, d.notes].some((v) => v && String(v).toLowerCase().includes(q))) {
        for (let p = t, n = 0; p && n < 20; p = thingById(p.parent_id), n++) shown.add(p.id);
      }
    }
  }
  const head = el("div", { class: "bp-head" },
    outlined("Find a place or thing", el("input", { type: "search", placeholder: " ", value: ui.bpFilter || "",
      oninput: (e) => { ui.bpFilter = e.target.value; const pos = e.target.selectionStart; render(); const f = $(".bp-head input"); if (f) { f.focus(); f.setSelectionRange(pos, pos); } } })),
    seg([["tree", "Tree"], ["table", "Table"], ["map", "Map"]], ui.bpMode || "tree", (v) => { ui.bpMode = v; try { localStorage.setItem("sw-bp-mode", v); } catch { /* fine */ } render(); }, "bp-mode"),
    chip("Wish list", { pressed: !!ui.bpWish, onclick: () => { ui.bpWish = !ui.bpWish; render(); }, title: "Show things on the wish list" }),
    viewsButton(), button("outlined", "Rules", () => openRulesDialog(), { icon: "bolt" }),
    button("tonal", "Add", () => openThing(null, {}), { icon: "add" }));
  if (things.length && ui.bpMode === "table") return el("div", { class: "bp wide" }, head, viewBlueprintTable());
  if (ui.bpMode === "map") return el("div", { class: "bp wide" }, head);
  if (!things.length) {
    return el("div", { class: "bp" }, head, el("p", { class: "empty" },
      "Nothing in the Blueprint yet. Add your home, then its floors, rooms and the things in them."));
  }
  const node = (t, depth) => {
    if (shown && !shown.has(t.id)) return null;
    if (!ui.bpWish && !shown && t.status === "wishlist") return null;
    const kids = thingKids(t.id).filter((k) => (shown ? shown.has(k.id) : ui.bpWish || k.status !== "wishlist"));
    const open = shown ? true : !!ui.bpOpen[t.id];
    const mine = tasksAt(t.id, false).filter((i) => i.status === "open");
    const all = tasksAt(t.id, true).filter((i) => i.status === "open");
    const toggle = () => { ui.bpOpen[t.id] = !open; render(); };
    const [kindName, ic] = THING_KINDS[t.kind] || THING_KINDS.thing;
    const d = t.details || {};
    const summary = [d.width && d.depth ? `${d.width}×${d.depth}${d.height ? `×${d.height}` : ""} cm` : "",
      d.botanical_name && d.botanical_name !== t.name ? d.botanical_name : "", d.placement || "",
      d.warranty_expiry ? `Warranty to ${shortDate(d.warranty_expiry)}${d.warranty_expiry < todayIso() ? " (ended)" : ""}` : ""].filter(Boolean).join(" · ");
    const li = el("li", { role: "treeitem", "aria-expanded": String(open), class: `bp-node k-${t.kind}${t.status !== "owned" ? " off" : ""}` },
      el("div", { class: "bp-row state", style: { "--depth": depth }, tabindex: "0", onclick: (e) => { if (!e.target.closest("button")) toggle(); },
        onkeydown: (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); toggle(); } } },
      icon(open ? "expand_more" : "chevron_right", "chev"), el("span", { class: "bp-ic", title: kindName }, icon(ic)),
      el("button", { type: "button", class: "bp-name", title: `Open ${t.name}`, onclick: (e) => { e.stopPropagation(); openThingPanel(t.id); } }, t.name, summary && !open ? el("small", {}, summary) : null),
      t.status !== "owned" ? smallChip(THING_STATUS[t.status]) : null,
      all.length ? el("span", { class: `bp-count${all.some((i) => i.overdue) ? " overdue" : ""}`,
        title: all.length === mine.length ? `${all.length} open` : `${all.length} open: ${mine.length} on ${t.name} itself, ${all.length - mine.length} inside it`,
        "aria-label": `${all.length} open tasks` }, `${all.length}`) : null,
      iconButton("add_link", `Connect ${t.name}`, () => openThingConnect(t))));
    if (open && !shown) li.append(thingCard(t, depth, mine));
    if (open && kids.length) li.append(el("ul", { role: "group" }, kids.map((k) => node(k, depth + 1))));
    return li;
  };
  return el("div", { class: "bp" }, head,
    el("ul", { class: "bp-tree", role: "tree", "aria-label": "Blueprint" }, thingKids(null).map((t) => node(t, 0))),
    q && !shown.size ? el("p", { class: "empty" }, "Nothing matches.") : null);
}

/* The opened place or thing: its details, its tasks, its connections, and a quick way to add to it. */
function thingCard(t, depth, mine) {
  const d = t.details || {};
  const facts = [...DETAIL_LABELS, ...(reg().fields || []).map((f) => [f.key, f.label, f.type])].filter(([k]) => d[k] !== undefined && d[k] !== "" && k !== "notes")
    .map(([k, text, type]) => [text, type === "date" ? shortDate(d[k]) : type === "url" ? (safeHref(d[k]) ? el("a", { href: d[k], target: "_blank", rel: "noopener" }, "Open") : String(d[k])) : k === "cost" ? `$${Number(d[k]).toLocaleString()}` : String(d[k])]);
  const ties = reg().ties.filter((x) => x.from_id === t.id || x.to_id === t.id).map((x) => {
    const other = thingById(x.from_id === t.id ? x.to_id : x.from_id);
    const words = TIE_KINDS[x.kind] || [x.kind, x.kind];
    return other ? chip(`${x.from_id === t.id ? words[0] : words[1]}: ${other.name}`, { icon: "hub", onclick: () => revealThing(other.id), title: `Show ${other.name}` }) : null;
  }).filter(Boolean);
  const done = tasksAt(t.id, false).filter((i) => i.status === "done");
  const add = el("form", { class: "bp-add", onsubmit: async (e) => {
    e.preventDefault();
    const input = e.target.querySelector("input");
    const title = input.value.trim();
    if (!title) return;
    input.value = "";
    const made = await act("POST", "api/items", { title, context: "home" });
    if (made && made.item) await act("POST", `api/items/${made.item.id}/where`, { thing_id: t.id }, `Added ${title} to ${t.name}`);
  } }, el("input", { type: "text", placeholder: `Add a task for ${t.name}`, "aria-label": `Add a task for ${t.name}`, maxlength: "300" }),
  iconButton("add", "Add task", (e) => e.currentTarget.form.requestSubmit()));
  return el("div", { class: "bp-card", style: { "--depth": depth } },
    facts.length ? el("dl", { class: "src-fields" }, facts.flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)])) : null,
    d.notes ? el("p", { class: "bp-notes" }, d.notes) : null,
    ties.length ? el("div", { class: "chips" }, ties) : null,
    el("div", { class: "bp-conns" },
      button("text", "Connections", () => openOutline("thing", t.id), { icon: "account_tree" }),
      button("text", "Connect", () => openConnectEnd({ kind: "thing", id: t.id, title: t.name }), { icon: "add_link" })),
    mine.length || done.length ? el("ul", { class: "list" }, mine.map((i) => row(i)), done.map((i) => row(i))) : null,
    add, filesStrip(`thing:${t.id}`, t.name));
}

function revealThing(id) {
  ui.bpFilter = "";
  for (let p = thingById(id), n = 0; p && n < 20; p = thingById(p.parent_id), n++) ui.bpOpen[p.id] = true;
  ui.bpOpen[id] = true;
  if (ui.view !== "blueprint") location.hash = "#/blueprint"; else render();
}

/* Add or edit a place or thing. */
function openThing(id, preset = {}) {
  if (id) { openThingPanel(id); return; }
  let dlg = $("#thing-dialog");
  if (!dlg) { dlg = el("dialog", { id: "thing-dialog", class: "wizard", "aria-labelledby": "thing-title" }); document.body.append(dlg); }
  const t = id ? thingById(id) : null;
  const st = t ? { name: t.name, kind: t.kind, parent_id: t.parent_id ? String(t.parent_id) : "", status: t.status, details: { ...(t.details || {}) } }
    : { name: "", kind: preset.kind || "thing", parent_id: preset.parent_id ? String(preset.parent_id) : "", status: "owned", details: {} };
  const tie = { kind: "connects_via", to: "" };
  const close = () => dlg.close();
  const save = async () => {
    const body = { name: st.name, kind: st.kind, parent_id: st.parent_id ? Number(st.parent_id) : null, status: st.status, details: st.details };
    const res = t ? await act("PATCH", `api/things/${t.id}`, body, `Saved ${st.name}`) : await act("POST", "api/things", body, `Added ${st.name}`);
    if (res) { close(); if (res.thing) { if (ui.view === "blueprint") revealThing(res.thing.id); openThingPanel(res.thing.id); } }
  };
  const draw = () => {
    const placeish = ["home", "floor", "room", "zone", "outside", "place", "person"].includes(st.kind);
    const show = DETAIL_LABELS.filter(([k]) => {
      if (st.details[k] !== undefined) return true;
      if (st.kind === "plant") return ["botanical_name", "placement", "plant_type", "sun", "plant_height", "plant_width", "spacing", "pruning", "fertiliser", "notes", "cost", "purchase_date", "supplier"].includes(k);
      if (placeish) return ["size_notes", "notes", "entity_id"].includes(k);
      return !["botanical_name", "placement", "plant_type", "sun", "plant_height", "plant_width", "spacing", "pruning", "fertiliser", "growth_speed", "size_notes"].includes(k);
    });
    const long = (k) => k === "notes" || k === "size_notes";
    for (const f of reg().fields || []) if (!show.some(([k]) => k === f.key)) show.push([f.key, f.label, f.type === "longtext" ? "longtext" : f.type === "text" ? undefined : f.type]);
    const field = ([k, text, type]) => {
      const own = (reg().fields || []).find((f) => f.key === k);
      if (own && own.type === "select") return outlined(text, select((own.choices || []).map((c) => [c, c]), st.details[k] || "", (v) => { st.details[k] = v; }, "—"));
      const area = k === "notes" || k === "size_notes" || type === "longtext";
      const input = el(area ? "textarea" : "input", { type: area ? undefined : (type || "text"), placeholder: " ",
        step: type === "number" ? "any" : undefined, rows: k === "notes" ? "4" : k === "size_notes" ? "3" : undefined,
        oninput: (e) => { st.details[k] = e.target.value; } });
      input.value = st.details[k] ?? "";
      return outlined(text, input);
    };
    const fields = show.filter(([k, , type]) => !long(k) && type !== "longtext").map(field);
    const longFields = show.filter(([k, , type]) => long(k) || type === "longtext").map(field);
    const myTies = t ? reg().ties.filter((x) => x.from_id === t.id || x.to_id === t.id) : [];
    const body = el("div", { class: "wizard-body" },
      outlined("Name", el("input", { value: st.name, maxlength: "200", oninput: (e) => { st.name = e.target.value; } })),
      el("div", { class: "two" },
        outlined("Kind", select(Object.entries(THING_KINDS).map(([k, [n]]) => [k, n]), st.kind, (v) => { st.kind = v; draw(); })),
        outlined("Status", select(Object.entries(THING_STATUS), st.status, (v) => { st.status = v; }))),
      outlined("Inside", select(thingOptions(t && t.id), st.parent_id, (v) => { st.parent_id = v; }, "Nowhere (top level)")),
      el("div", { class: "two" }, fields), longFields,
      t ? el("div", { class: "group" }, el("span", { class: "label" }, "Connections"),
        myTies.length ? el("div", { class: "chips" }, myTies.map((x) => {
          const other = thingById(x.from_id === t.id ? x.to_id : x.from_id);
          const words = TIE_KINDS[x.kind] || [x.kind, x.kind];
          return chip(`${x.from_id === t.id ? words[0] : words[1]}: ${other ? other.name : "?"}`, { icon: "close", title: "Remove this connection",
            onclick: async () => { await act("DELETE", `api/ties/${x.id}`, undefined, "Connection removed"); draw(); } });
        })) : null,
        el("div", { class: "two" },
          outlined("Connection", select(Object.entries(TIE_KINDS).map(([k, [n]]) => [k, n]), tie.kind, (v) => { tie.kind = v; })),
          outlined("To", select(thingOptions(t.id), tie.to, (v) => { tie.to = v; }, "Choose…"))),
        button("text", "Connect", async () => {
          if (!tie.to) { toast("Choose what to connect it to"); return; }
          await act("POST", "api/ties", { kind: tie.kind, from_id: t.id, to_id: Number(tie.to) }, "Connected");
          tie.to = ""; draw();
        }, { icon: "add_link" })) : null);
    dlg.replaceChildren(
      el("div", { class: "wizard-head" }, el("h2", { id: "thing-title" }, t ? `Edit ${t.name}` : "Add a place or thing"), iconButton("close", "Close", close)),
      body,
      el("div", { class: "wizard-foot" },
        t ? button("text", "Delete", async () => {
          if (!confirm(`Remove ${t.name}? What's inside it moves up a level, and its tasks stay.`)) return;
          if (await act("DELETE", `api/things/${t.id}`, undefined, `Removed ${t.name}`)) close();
        }, { icon: "delete", cls: "danger" }) : null,
        t ? button("text", "Add inside", () => openThing(null, { parent_id: t.id, kind: ["home"].includes(t.kind) ? "floor" : ["floor", "outside"].includes(t.kind) ? "room" : t.kind === "room" ? "zone" : "thing" }), { icon: "add" }) : null,
        el("span", { class: "spacer" }),
        button("filled", t ? "Save" : "Add", save, { icon: "check" })));
  };
  draw();
  if (!dlg.open) dlg.showModal();
}

/* ----- Files: photos, receipts, warranties and manuals, kept in Airtable with a thumbnail here ----- */

const FILE_KINDS = ["Photo", "Receipt", "Warranty", "Manual", "Model"];
function filesFor(owner) { return (reg().files || []).filter((f) => f.owner === owner); }

function shrinkImage(file, max, quality) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality).split(",")[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That picture couldn't be read")); };
    img.src = url;
  });
}
function readBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = () => reject(new Error("That file couldn't be read"));
    r.readAsDataURL(file);
  });
}

async function uploadFile(owner, file, kind, label) {
  const image = file.type.startsWith("image/");
  if (!image && file.size > 5 * 1024 * 1024) { toast("That file is over Airtable's 5 MB limit", { error: true }); return; }
  toast(`Adding ${file.name}…`);
  try {
    const data = image ? await shrinkImage(file, 2400, 0.85) : await readBase64(file);
    const thumb = image ? await shrinkImage(file, 320, 0.72) : null;
    const name = `${kind}: ${label}`;
    await act("POST", "api/files", { owner, kind, name, filename: image ? file.name.replace(/\.[^.]+$/, "") + ".jpg" : file.name,
      content_type: image ? "image/jpeg" : (file.type || "application/octet-stream"), data, thumb }, `Added ${name}`);
  } catch (err) { toast(err.message || String(err), { error: true }); }
}

/* The files on a task, place or thing, and a way to add one. */
function filesStrip(owner, label) {
  const mine = filesFor(owner);
  const ready = reg().files_ready;
  const st = (ui.fileKind = ui.fileKind || {});
  const kind = st[owner] || "Photo";
  const input = el("input", { type: "file", accept: "image/*,application/pdf", hidden: true,
    onchange: (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) uploadFile(owner, f, kind, label); } });
  return el("div", { class: "files" },
    mine.length ? el("ul", { class: "file-list", "aria-label": "Files" }, mine.map((f) => el("li", { class: "file" },
      el("a", { href: f.url || "#", target: "_blank", rel: "noopener", title: `${f.name}: open in Airtable` },
        f.thumb ? el("img", { src: `api/files/${f.id}/thumb`, alt: f.name, loading: "lazy" }) : el("span", { class: "file-ic" }, icon("description")),
        el("span", { class: "file-kind" }, f.kind)),
      iconButton("close", `Remove ${f.name}`, async () => {
        if (!confirm(`Remove ${f.name}? It's deleted from Airtable too.`)) return;
        await act("DELETE", `api/files/${f.id}`, undefined, `Removed ${f.name}`);
      }, "file-x")))) : null,
    ready ? el("div", { class: "file-add" },
      el("select", { "aria-label": "Kind of file", onchange: (e) => { st[owner] = e.target.value; } },
        FILE_KINDS.map((k) => el("option", { value: k, selected: k === kind }, k))),
      input, button("text", "Add file", () => input.click(), { icon: "add_photo_alternate" }))
      : el("small", { class: "file-hint" }, "To add photos and receipts, put your Airtable token and base in the Stimworld app's Configuration."));
}

/* ----- the Blueprint as a table: sort, filter, reorder, hide and group columns; edit in place ----- */

const BP_COLUMNS = [
  { key: "name", label: "Name", fixed: true }, { key: "kind", label: "Kind" }, { key: "where", label: "In" },
  { key: "status", label: "Status" }, { key: "open", label: "Open tasks", type: "number" }, { key: "files", label: "Files", type: "number" },
  { key: "width", label: "Width (cm)", type: "number", detail: true }, { key: "depth", label: "Depth (cm)", type: "number", detail: true },
  { key: "height", label: "Height (cm)", type: "number", detail: true }, { key: "supplier", label: "Supplier", detail: true },
  { key: "cost", label: "Cost ($)", type: "number", detail: true }, { key: "purchase_date", label: "Bought", type: "date", detail: true },
  { key: "warranty_expiry", label: "Warranty until", type: "date", detail: true }, { key: "serial", label: "Serial", detail: true },
  { key: "entity_id", label: "HA entity", detail: true }, { key: "botanical_name", label: "Botanical name", detail: true },
  { key: "placement", label: "Placement", detail: true }, { key: "link", label: "Link", type: "url", detail: true },
  { key: "notes", label: "Notes", type: "longtext", detail: true },
  { key: "estimated_cost", label: "Estimated cost ($)", type: "number", detail: true }, { key: "plant_type", label: "Plant type", detail: true },
  { key: "sun", label: "Sun", detail: true }, { key: "plant_height", label: "Grows to (height)", detail: true }, { key: "plant_width", label: "Grows to (width)", detail: true },
  { key: "spacing", label: "Spacing", detail: true }, { key: "growth_speed", label: "Growth", detail: true }, { key: "pruning", label: "Pruning", detail: true },
  { key: "fertiliser", label: "Fertiliser", detail: true }, { key: "native", label: "Native to", detail: true }, { key: "growth_habit", label: "Growth habit", detail: true },
  { key: "root_style", label: "Roots", detail: true }, { key: "leaf_colour", label: "Leaf colour", detail: true }, { key: "flower_colour", label: "Flower colour", detail: true },
  { key: "flower_type", label: "Flower type", detail: true }, { key: "flower_season", label: "Flowers in", detail: true },
  { key: "berry_colour", label: "Berry colour", detail: true }, { key: "berry_season", label: "Berries in", detail: true },
  { key: "tolerances", label: "Tolerates", detail: true }, { key: "size_notes", label: "Measurements", type: "longtext", detail: true },
  { key: "care_guide", label: "Care guide", type: "longtext", detail: true },
];
const BP_HIDDEN = ["entity_id", "botanical_name", "placement", "link", "serial", "files", "estimated_cost", "plant_type", "sun", "plant_height", "plant_width",
  "spacing", "growth_speed", "pruning", "fertiliser", "native", "growth_habit", "root_style", "leaf_colour", "flower_colour", "flower_type", "flower_season",
  "berry_colour", "berry_season", "tolerances", "size_notes", "care_guide"];

function bpPrefs() {
  if (!ui.bpTable) {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem("sw-bp-table") || "{}"); } catch { saved = {}; }
    ui.bpTable = { order: [], hidden: BP_HIDDEN, sort: { key: "where", dir: 1 }, group: "room", ...saved, filters: {} };
  }
  return ui.bpTable;
}
function bpSave() { try { localStorage.setItem("sw-bp-table", JSON.stringify({ ...ui.bpTable, filters: undefined })); } catch { /* fine */ } }
function bpColumns() {
  const p = bpPrefs();
  const labels = reg().labels || {};
  const all = [...BP_COLUMNS.map((c) => ({ ...c, base: c.label, label: labels[c.key] || c.label,
      choices: c.key === "kind" ? Object.values(THING_KINDS).map(([n]) => n) : c.key === "status" ? Object.values(THING_STATUS) : undefined,
      type: c.key === "kind" || c.key === "status" ? "choice" : c.type })),
    ...(reg().fields || []).map((f) => ({ key: f.key, label: f.label, type: f.type === "select" ? "choice" : f.type, fieldType: f.type, choices: f.choices || [], detail: true, own: true }))];
  const pos = (k) => { const i = p.order.indexOf(k); return i < 0 ? 1000 + all.findIndex((c) => c.key === k) : i; };
  return all.sort((a, b) => (a.fixed ? -1 : b.fixed ? 1 : pos(a.key) - pos(b.key)));
}
function roomOf(t) {
  for (let p = thingById(t.parent_id), n = 0; p && n < 20; p = thingById(p.parent_id), n++) {
    if (["room", "outside", "floor", "home", "place", "person"].includes(p.kind)) return p;
  }
  return null;
}
function bpValue(t, key) {
  const d = t.details || {};
  if (key === "name") return t.name;
  if (key === "kind") return (THING_KINDS[t.kind] || [t.kind])[0];
  if (key === "status") return THING_STATUS[t.status] || t.status;
  if (key === "where") return t.parent_id ? thingPath(t.parent_id).slice(-2).join(" › ") : "";
  if (key === "open") return tasksAt(t.id, true).filter((i) => i.status === "open").length;
  if (key === "files") return filesFor(`thing:${t.id}`).length;
  return d[key] ?? "";
}
function bpCompare(a, b, col) {
  const x = bpValue(a, col.key), y = bpValue(b, col.key);
  if (x === "" && y !== "") return 1;
  if (y === "" && x !== "") return -1;
  const nx = Number(x), ny = Number(y);
  if (col.type === "number" || (!Number.isNaN(nx) && !Number.isNaN(ny) && x !== "" && y !== "")) return nx - ny;
  return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" });
}

function saveDetail(t, key, value) {
  return act("PATCH", `api/things/${t.id}`, { details: { [key]: value === "" ? null : value } });
}

function bpCell(t, col) {
  const d = t.details || {};
  if (col.key === "name") {
    return el("td", { class: "bp-tname" }, el("button", { type: "button", class: "linkish", onclick: () => openThing(t.id), title: `Edit ${t.name}` },
      el("span", { class: "bp-ic sm" }, icon((THING_KINDS[t.kind] || THING_KINDS.thing)[1])), t.name));
  }
  if (col.key === "status") {
    return el("td", {}, select(Object.entries(THING_STATUS), t.status, (v) => act("PATCH", `api/things/${t.id}`, { status: v })));
  }
  if (col.key === "kind") {
    return el("td", {}, select(Object.entries(THING_KINDS).map(([k, [n]]) => [k, n]), t.kind, (v) => act("PATCH", `api/things/${t.id}`, { kind: v })));
  }
  if (col.key === "where") {
    return el("td", {}, select(thingOptions(t.id), t.parent_id ? String(t.parent_id) : "", (v) => act("PATCH", `api/things/${t.id}`, { parent_id: v ? Number(v) : null }), "Top level"));
  }
  if (col.key === "open" || col.key === "files") {
    const n = bpValue(t, col.key);
    return el("td", { class: "num" }, n ? el("button", { type: "button", class: "linkish", onclick: () => revealThing(t.id) }, String(n)) : "");
  }
  if (col.own && col.type === "choice") {
    return el("td", {}, select(col.choices.map((c) => [c, c]), d[col.key] || "", (v) => saveDetail(t, col.key, v), "—"));
  }
  const type = col.type === "longtext" ? "text" : col.type || "text";
  const input = el("input", { type, value: d[col.key] ?? "", step: type === "number" ? "any" : null, "aria-label": `${col.label} of ${t.name}`,
    onchange: (e) => saveDetail(t, col.key, e.target.value), onkeydown: (e) => { if (e.key === "Enter") e.target.blur(); } });
  if (col.type === "longtext") input.title = d[col.key] || "";
  return el("td", { class: col.type === "number" ? "num" : "" }, input);
}

function viewBlueprintTable() {
  const p = bpPrefs();
  const cols = bpColumns();
  const shownCols = cols.filter((c) => c.fixed || !p.hidden.includes(c.key));
  const q = (ui.bpFilter || "").trim().toLowerCase();
  let rows = reg().things.filter((t) => (ui.bpWish || (p.filters || {}).status || t.status !== "wishlist"));
  if (q) rows = rows.filter((t) => [t.name, ...Object.values(t.details || {})].some((v) => v && String(v).toLowerCase().includes(q)));
  for (const [key, f] of Object.entries(p.filters || {})) {
    const col = cols.find((c) => c.key === key);
    if (col && f && f.op) rows = rows.filter((t) => bpMatch(t, col, f));
  }
  const sortCol = cols.find((c) => c.key === p.sort.key) || cols[0];
  rows.sort((a, b) => bpCompare(a, b, sortCol) * p.sort.dir || a.name.localeCompare(b.name));
  const groupCol = p.group && p.group.startsWith("col:") ? cols.find((c) => `col:${c.key}` === p.group) : null;
  const groupOf = (t) => {
    if (groupCol) { const v = bpValue(t, groupCol.key); return v === "" ? `No ${groupCol.label.toLowerCase()}` : groupCol.type === "date" ? shortDate(v) : String(v); }
    if (p.group === "kind") return (THING_KINDS[t.kind] || [t.kind])[0];
    if (p.group === "status") return THING_STATUS[t.status] || t.status;
    if (p.group === "room") { const r = roomOf(t); return r ? thingPath(r.id).slice(-2).join(" › ") : "Top level"; }
    return "";
  };
  const groups = new Map();
  for (const t of rows) { const g = groupOf(t); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(t); }

  let dragKey = null;
  const th = (c) => el("th", { scope: "col", draggable: c.fixed ? null : "true", class: `${c.type === "number" ? "num" : ""}${p.sort.key === c.key ? " sorted" : ""}`,
    "aria-sort": p.sort.key === c.key ? (p.sort.dir > 0 ? "ascending" : "descending") : null,
    ondragstart: (e) => { dragKey = c.key; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", c.key); },
    ondragover: (e) => { if (dragKey && dragKey !== c.key && !c.fixed) { e.preventDefault(); e.currentTarget.classList.add("drop"); } },
    ondragleave: (e) => e.currentTarget.classList.remove("drop"),
    ondrop: (e) => {
      e.preventDefault();
      const keys = cols.filter((x) => !x.fixed).map((x) => x.key).filter((k) => k !== dragKey);
      keys.splice(keys.indexOf(c.key), 0, dragKey);
      p.order = keys; dragKey = null; bpSave(); render();
    } },
  el("button", { type: "button", class: "th-btn", title: `${c.label}: sort, filter, rename`, "aria-haspopup": "dialog",
    onclick: (e) => openColumnMenu(c, e.currentTarget) },
  c.label, p.sort.key === c.key ? icon(p.sort.dir > 0 ? "arrow_upward" : "arrow_downward") : null,
  (p.filters || {})[c.key] ? icon("filter_list", "on") : null, icon("keyboard_arrow_down", "chev")));
  const body = [];
  for (const [g, list] of groups) {
    if (p.group !== "none") body.push(el("tr", { class: "bp-group" }, el("th", { colspan: String(shownCols.length), scope: "rowgroup" }, g || "—", el("small", {}, ` ${list.length}`))));
    for (const t of list) body.push(el("tr", { class: t.status !== "owned" ? "off" : "" }, shownCols.map((c) => bpCell(t, c))));
  }
  const table = el("div", { class: "bp-table-wrap" }, el("table", { class: "bp-table" },
    el("thead", {}, el("tr", {}, shownCols.map(th))),
    el("tbody", {}, body.length ? body : el("tr", {}, el("td", { colspan: String(shownCols.length), class: "empty" }, "Nothing matches.")))));
  const tools = el("div", { class: "bp-tools" },
    outlined("Group by", select([["room", "Room"], ["none", "Nothing"], ...cols.filter((c) => !["name", "notes"].includes(c.key)).map((c) => [`col:${c.key}`, c.label])],
      p.group === "kind" ? "col:kind" : p.group === "status" ? "col:status" : p.group, (v) => { p.group = v; bpSave(); render(); })),
    button("outlined", "Fields", () => openFieldsDialog(), { icon: "table_rows" }),
    Object.entries(p.filters || {}).filter(([, f]) => f && f.op).map(([key, f]) => {
      const c = cols.find((x) => x.key === key);
      return c ? chip(filterText(c, f), { icon: "close", title: "Remove this filter", onclick: () => { delete p.filters[key]; render(); } }) : null;
    }),
    el("small", {}, `${rows.length} of ${reg().things.length}`));
  return el("div", { class: "bp-table-view" }, tools, table);
}

/* Show, hide and add columns. Your own fields show in the editor too. */
function openFieldsDialog() {
  let dlg = $("#fields-dialog");
  if (!dlg) { dlg = el("dialog", { id: "fields-dialog", class: "wizard", "aria-labelledby": "fields-title" }); document.body.append(dlg); }
  const p = bpPrefs();
  const add = { label: "", type: "text", choices: "" };
  const draw = () => {
    const cols = bpColumns();
    dlg.replaceChildren(
      el("div", { class: "wizard-head" }, el("h2", { id: "fields-title" }, "Fields"), iconButton("close", "Close", () => dlg.close())),
      el("div", { class: "wizard-body" },
        el("p", {}, "Tick the columns to show. Drag a column's heading in the table to move it."),
        el("ul", { class: "field-list" }, cols.filter((c) => !c.fixed).map((c) => el("li", {},
          el("label", { class: "fl-row" }, el("input", { type: "checkbox", checked: !p.hidden.includes(c.key),
            onchange: (e) => { p.hidden = e.target.checked ? p.hidden.filter((k) => k !== c.key) : [...p.hidden, c.key]; bpSave(); render(); } }),
          el("span", {}, c.label), c.own ? el("small", {}, " your field") : null),
          c.own ? iconButton("delete", `Remove ${c.label}`, async () => {
            if (!confirm(`Remove the ${c.label} column? Values typed in it are kept, hidden.`)) return;
            await act("DELETE", `api/register/fields/${c.key}`, undefined, `Removed ${c.label}`); draw();
          }) : null))),
        el("div", { class: "group" }, el("span", { class: "label" }, "Add a field"),
          el("div", { class: "two" },
            outlined("Name", el("input", { maxlength: "60", value: add.label, oninput: (e) => { add.label = e.target.value; } })),
            outlined("Type", select([["text", "Text"], ["longtext", "Long text"], ["number", "Number"], ["date", "Date"], ["url", "Link"], ["select", "Single choice"]], add.type, (v) => { add.type = v; draw(); }))),
          add.type === "select" ? outlined("Choices, separated by commas", el("input", { value: add.choices, oninput: (e) => { add.choices = e.target.value; } })) : null,
          button("tonal", "Add field", async () => {
            if (!add.label.trim()) { toast("Give the field a name"); return; }
            const res = await act("POST", "api/register/fields", { label: add.label, type: add.type, choices: add.choices }, `Added ${add.label}`);
            if (res && res.field) { p.hidden = p.hidden.filter((k) => k !== res.field.key); bpSave(); }
            draw();
          }, { icon: "add" }))));
  };
  draw();
  if (!dlg.open) dlg.showModal();
}

/* ----- places and things in the side panel, like tasks ----- */

/* A searchable list of places and things to pick from, with "add it" when nothing matches exactly. */
function thingPickList(query, skip, onPick, onCreate, createWord = "thing") {
  const q = (query || "").trim().toLowerCase();
  const list = el("ul", { class: "pick-list", "aria-label": "Places and things" });
  const hits = reg().things.filter((t) => !skip.has(t.id) && (!q || t.name.toLowerCase().includes(q)
      || String((t.details || {}).botanical_name || "").toLowerCase().includes(q)))
    .sort((a, b) => (q ? a.name.toLowerCase().indexOf(q) - b.name.toLowerCase().indexOf(q) : 0) || a.name.localeCompare(b.name))
    .slice(0, q ? 10 : 8);
  for (const t of hits) {
    list.append(el("li", {}, el("button", { type: "button", class: "state", onclick: () => onPick(t) },
      icon((THING_KINDS[t.kind] || THING_KINDS.thing)[1]),
      el("span", { class: "t" }, t.name, el("small", {}, [(THING_KINDS[t.kind] || [t.kind])[0], thingPath(t.id).slice(0, -1).slice(-2).join(" › ")].filter(Boolean).join(" in ").replace(/ in $/, ""))))));
  }
  if (onCreate && q && !reg().things.some((t) => t.name.toLowerCase() === q)) {
    list.append(el("li", {}, el("button", { type: "button", class: "state new", onclick: () => onCreate(query.trim()) },
      icon("add"), el("span", { class: "t" }, `Add “${query.trim()}” as a new ${createWord}`))));
  }
  if (!list.children.length) list.append(el("li", { class: "empty" }, q ? "Nothing matches." : "Nothing to choose yet."));
  return list;
}

/* One place or thing in a Connections list: open it, or remove the connection. */
function thingConnRow(t, sub, onRemove) {
  return el("li", { "data-kind": "thing" }, el("span", { class: "icon-btn tick" }, icon((THING_KINDS[t.kind] || THING_KINDS.thing)[1])),
    el("button", { type: "button", class: "t", title: `Open ${t.name}`, onclick: () => openThingPanel(t.id) }, t.name, sub ? el("small", {}, sub) : null),
    onRemove ? iconButton("close", `Remove the connection to ${t.name}`, onRemove) : null);
}

const THING_CONNECT_KINDS = [
  ["task", "Task here"], ["inside", "Inside"], ["contains", "Put inside it"],
  ["connects_via", "Connects via"], ["member_of", "In a group"], ["lent_to", "Lent to"],
];

/* Connect a place or thing: the same dialog as tasks, searching tasks or places and things. */
function openThingConnect(t, kind = "task") {
  const dlg = connectDialog();
  const st = { kind, q: "" };
  const done = (msg) => { toast(msg); closeConnect(); };
  const results = () => {
    if (st.kind === "task") {
      const q = st.q.trim().toLowerCase();
      const list = el("ul", { class: "pick-list", "aria-label": "Tasks" });
      const tasks = S.items.filter((i) => i.status === "open" && i.thing_id !== t.id && (!q || i.title.toLowerCase().includes(q)))
        .sort((a, b) => (q ? a.title.toLowerCase().indexOf(q) - b.title.toLowerCase().indexOf(q) : 0)).slice(0, 8);
      for (const i of tasks) {
        list.append(el("li", {}, el("button", { type: "button", class: "state", onclick: async () => {
          await act("POST", `api/items/${i.id}/where`, { thing_id: t.id }); done(`${i.title} is at ${t.name}`);
        } }, icon("radio_button_unchecked"), el("span", { class: "t" }, i.title, i.thing_id && thingById(i.thing_id) ? el("small", {}, `Now at ${thingById(i.thing_id).name}`) : null))));
      }
      if (q && !S.items.some((i) => i.status === "open" && i.title.toLowerCase() === q)) {
        list.append(el("li", {}, el("button", { type: "button", class: "state new", onclick: async () => {
          const made = await api("POST", "api/items", { title: st.q.trim(), context: "home" });
          await act("POST", `api/items/${made.item.id}/where`, { thing_id: t.id }); done(`Added ${st.q.trim()} at ${t.name}`);
        } }, icon("add"), el("span", { class: "t" }, `Add “${st.q.trim()}” as a new task`))));
      }
      if (!list.children.length) list.append(el("li", { class: "empty" }, q ? "Nothing matches." : "No open tasks yet."));
      return list;
    }
    const below = thingBelow(t.id);
    const skip = new Set([t.id]);
    if (st.kind === "inside") below.forEach((id) => skip.add(id));
    if (st.kind === "contains") { for (let p = thingById(t.parent_id), n = 0; p && n < 20; p = thingById(p.parent_id), n++) skip.add(p.id); }
    if (st.kind === "member_of") reg().things.filter((x) => x.kind !== "group").forEach((x) => skip.add(x.id));
    if (st.kind === "lent_to") reg().things.filter((x) => x.kind !== "person").forEach((x) => skip.add(x.id));
    const pick = async (o) => {
      if (st.kind === "inside") { await act("PATCH", `api/things/${t.id}`, { parent_id: o.id }); return done(`${t.name} is inside ${o.name}`); }
      if (st.kind === "contains") { await act("PATCH", `api/things/${o.id}`, { parent_id: t.id }); return done(`${o.name} is inside ${t.name}`); }
      await act("POST", "api/ties", { kind: st.kind, from_id: t.id, to_id: o.id });
      return done(`${t.name}: ${THING_CONNECT_KINDS.find(([k]) => k === st.kind)[1].toLowerCase()} ${o.name}`);
    };
    const newKind = { member_of: "group", lent_to: "person" }[st.kind] || "thing";
    const create = async (name) => {
      const made = await api("POST", "api/things", { name, kind: newKind, ...(st.kind === "contains" ? { parent_id: t.id } : {}) });
      if (st.kind === "contains") { await act("GET", "api/state"); return done(`Added ${name} inside ${t.name}`); }
      return pick(made.thing);
    };
    return thingPickList(st.q, skip, pick, create, newKind === "thing" ? "thing" : newKind);
  };
  const draw = () => {
    const search = el("input", { type: "search", placeholder: " ", value: st.q,
      oninput: (e) => { st.q = e.target.value; body.querySelector(".pick-list").replaceWith(results()); },
      onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); const b = dlg.querySelector(".pick-list button"); if (b) b.click(); } } });
    const body = el("div", { class: "wizard-body" },
      el("div", { class: "chips conn-kinds", role: "group", "aria-label": "How they're connected" },
        THING_CONNECT_KINDS.map(([v, text]) => chip(text, { pressed: st.kind === v, onclick: () => { st.kind = v; draw(); } }))),
      el("p", { class: "conn-explain" }, {
        task: `Choose or add a task about ${t.name}.`,
        inside: `Choose where ${t.name} is: a room, a zone, or a thing it's kept in or part of.`,
        contains: `Choose something that's inside ${t.name} or part of it.`,
        connects_via: `Choose the hub or bridge ${t.name} works through.`,
        member_of: `Choose or add a group, like "Water plants". A task on the group counts for everything in it.`,
        lent_to: `Choose or add the person who has ${t.name}. It shows as Lent until you remove this.`,
      }[st.kind]),
      outlined(st.kind === "task" ? "Search tasks" : st.kind === "member_of" ? "Search groups" : st.kind === "lent_to" ? "Search people" : "Search places and things", search),
      results());
    dlg.replaceChildren(el("div", { class: "wizard-head" }, el("h2", { id: "connect-title" }, `Connect ${t.name}`), iconButton("close", "Close", closeConnect)), body);
    setTimeout(() => { search.focus(); search.setSelectionRange(search.value.length, search.value.length); }, 0);
  };
  draw();
  if (!dlg.open) dlg.showModal();
}

function renderThingPanel(panel, scrim, t) {
  if (panelEditing() && panel.dataset.id === `t${t.id}`) { panel.dataset.stale = "1"; return; }
  const scroll = panel.dataset.id === `t${t.id}` ? panel.scrollTop : 0;
  panel.dataset.id = `t${t.id}`;
  panel.dataset.stale = "";
  panel.hidden = false;
  scrim.hidden = window.innerWidth >= 840;
  document.body.classList.add("sheet-open");
  const phone = isPhone();
  const d = t.details || {};
  const [kindName, ic] = THING_KINDS[t.kind] || THING_KINDS.thing;
  const save = (body, ok) => act("PATCH", `api/things/${t.id}`, body, ok);
  const head = el("div", { class: "head" }, phone ? el("div", { class: "grab", "aria-hidden": "true" }) : null,
    el("h2", {}, kindName),
    iconButton("account_tree", "Show in Blueprint", () => { ui.openThingId = null; revealThing(t.id); }),
    iconButton("close", "Close (Esc)", closePanel));
  const mine = tasksAt(t.id, false);
  const open = mine.filter((i) => i.status === "open");
  const inner = tasksAt(t.id, true).filter((i) => i.status === "open" && i.thing_id !== t.id);
  const acts = el("div", { class: "acts" },
    button("filled", "Connect", () => openThingConnect(t), { icon: "add_link" }),
    button("tonal", "Add inside", () => openThing(null, { parent_id: t.id, kind: t.kind === "home" ? "floor" : ["floor", "outside"].includes(t.kind) ? "room" : t.kind === "room" ? "zone" : "thing" }), { icon: "add" }));

  const form = el("form", { onsubmit: (e) => e.preventDefault() });
  const name = el("input", { value: t.name, maxlength: "200", onchange: (e) => { if (e.target.value.trim() && e.target.value !== t.name) save({ name: e.target.value }); } });
  form.append(el("div", { class: "title-block" }, outlined("Name", name, "big"),
    el("small", { class: "syncs" }, [t.parent_id ? `In ${thingPath(t.parent_id).slice(-3).join(" › ")}` : "Top level",
      open.length || inner.length ? `${open.length + inner.length} open task${open.length + inner.length === 1 ? "" : "s"}` : ""].filter(Boolean).join(" · "))));
  form.append(el("div", { class: "two" },
    outlined("Kind", select(Object.entries(THING_KINDS).map(([k, [n]]) => [k, n]), t.kind, (v) => save({ kind: v }))),
    outlined("Status", select(Object.entries(THING_STATUS), t.status, (v) => save({ status: v })))));

  // tasks on it: the same rows as everywhere else, and a box to add one
  const add = el("input", { placeholder: " ", maxlength: "300", onkeydown: async (e) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const title = e.target.value.trim();
    if (!title) return;
    e.target.value = "";
    const made = await api("POST", "api/items", { title, context: "home" });
    await act("POST", `api/items/${made.item.id}/where`, { thing_id: t.id }, `Added ${title} at ${t.name}`);
  } });
  form.append(el("div", { class: "group" }, el("span", { class: "label" }, open.length ? `Tasks, ${open.length} open` : "Tasks"),
    mine.length ? el("ul", { class: "list" }, open.map((i) => row(i)), mine.filter((i) => i.status !== "open").map((i) => row(i))) : null,
    outlined(`Add a task for ${t.name}`, add, "conn-add"),
    inner.length ? el("small", { class: "conn-help" }, `${inner.length} more open inside it. Open the places and things below to see them.`) : null));

  // connections: where it is, what's in it, the ties either way
  const conns = el("div", { class: "group conns" }, el("div", { class: "conns-head" }, el("span", { class: "label" }, "Connections"),
    button("text", "Connect", () => openThingConnect(t), { icon: "add_link" })));
  const parent = thingById(t.parent_id);
  if (parent) conns.append(el("div", { class: "sub" }, "Inside"), el("ul", { class: "conn-list" }, thingConnRow(parent, (THING_KINDS[parent.kind] || [""])[0], null)));
  const kids = thingKids(t.id);
  if (kids.length) conns.append(el("div", { class: "sub" }, `Holds ${kids.length}`), el("ul", { class: "conn-list" }, kids.map((k) => {
    const n = tasksAt(k.id, true).filter((i) => i.status === "open").length;
    return thingConnRow(k, [(THING_KINDS[k.kind] || [""])[0], n ? `${n} open` : "", k.status !== "owned" ? THING_STATUS[k.status] : ""].filter(Boolean).join(" · "), null);
  })));
  const ties = reg().ties.filter((x) => x.from_id === t.id || x.to_id === t.id);
  for (const [kindKey, [out, back]] of Object.entries(TIE_KINDS)) {
    const list = ties.filter((x) => x.kind === kindKey);
    if (!list.length) continue;
    for (const dir of ["out", "back"]) {
      const sub = list.filter((x) => (dir === "out" ? x.from_id === t.id : x.to_id === t.id));
      if (!sub.length) continue;
      conns.append(el("div", { class: "sub" }, dir === "out" ? out : back), el("ul", { class: "conn-list" }, sub.map((x) => {
        const other = thingById(dir === "out" ? x.to_id : x.from_id);
        return other ? thingConnRow(other, (THING_KINDS[other.kind] || [""])[0], () => act("DELETE", `api/ties/${x.id}`, undefined, "Connection removed")) : null;
      })));
    }
  }
  if (!parent && !kids.length && !ties.length) conns.append(el("small", { class: "conn-help" }, "Say where it is, what's inside it, what it connects via, which groups it's in, or who has borrowed it."));
  form.append(conns);

  form.append(el("div", { class: "group" }, el("span", { class: "label" }, "Files"), filesStrip(`thing:${t.id}`, t.name)));

  // details, then notes: each saves when you leave it
  const placeish = ["home", "floor", "room", "zone", "outside", "place", "person"].includes(t.kind);
  const wanted = DETAIL_LABELS.filter(([k]) => {
    if (d[k] !== undefined && d[k] !== "") return true;
    if (t.kind === "plant") return [...PLANT_KEYS, "cost", "purchase_date", "supplier"].includes(k);
    if (placeish) return ["size_notes", "entity_id", "map_room"].includes(k);
    return k !== "map_room" && k !== "size_notes" && !PLANT_KEYS.includes(k);
  }).filter(([k]) => k !== "notes");
  const own = (reg().fields || []).map((f) => [f.key, f.label, f.type === "text" ? undefined : f.type]);
  const field = ([k, text, type]) => {
    const own = (reg().fields || []).find((f) => f.key === k);
    if (own && own.type === "select") return outlined(text, select((own.choices || []).map((c) => [c, c]), d[k] || "", (v) => save({ details: { [k]: v || null } }), "—"));
    if (k === "map_room") return outlined(text, select(MAP_ROOMS, d[k] || "", (v) => save({ details: { map_room: v || null } }), "Not on the map"));
    const area = k === "size_notes" || k === "care_guide" || type === "longtext";
    const input = el(area ? "textarea" : "input", { type: area ? undefined : (type || "text"), placeholder: " ", rows: k === "care_guide" ? "8" : area ? "3" : undefined,
      step: type === "number" ? "any" : undefined, onchange: (e) => save({ details: { [k]: e.target.value === "" ? null : e.target.value } }) });
    input.value = d[k] ?? "";
    return outlined(text, input);
  };
  // per device: pinned details sit above everything, hidden ones fold away
  const fp = fieldPrefs();
  const allDefs = [...DETAIL_LABELS.filter(([k]) => k !== "notes"), ...own];
  const defOf = (k) => allDefs.find(([x]) => x === k);
  const isLong = ([k, , type]) => k === "size_notes" || k === "care_guide" || type === "longtext";
  const withActs = (def) => el("div", { class: "pf" }, field(def), el("div", { class: "pf-acts" },
    iconButton("keep", `Pin ${def[1]} to the top`, () => pinField(def[0])), iconButton("visibility_off", `Hide ${def[1]} on this device`, () => hideField(def[0]))));
  const pinnedDefs = fp.pinned.map(defOf).filter(Boolean);
  if (pinnedDefs.length) {
    const pinBox = el("div", { class: "group pinned" }, el("span", { class: "label" }, icon("keep"), "Pinned"),
      el("div", { class: "pinned-list" }, pinnedDefs.map((def, i) => el("div", { class: "pf" }, field(def), el("div", { class: "pf-acts" },
        i > 0 ? iconButton("arrow_upward", `Move ${def[1]} up`, () => moveField(def[0], -1)) : null,
        i < pinnedDefs.length - 1 ? iconButton("arrow_downward", `Move ${def[1]} down`, () => moveField(def[0], 1)) : null,
        iconButton("keep_off", `Unpin ${def[1]}`, () => pinField(def[0])))))));
    form.querySelector(".two").after(pinBox);
  }
  const shown = [...wanted, ...own].filter(([k]) => !fp.pinned.includes(k) && !fp.hidden.includes(k));
  const short = shown.filter((def) => !isLong(def));
  const long = shown.filter(isLong);
  const hiddenDefs = fp.hidden.map(defOf).filter(Boolean);
  const notes = el("textarea", { rows: "4", onchange: (e) => save({ details: { notes: e.target.value || null } }) });
  notes.value = d.notes || "";
  form.append(el("details", { class: "more", open: ui.thingMore !== false, ontoggle: (e) => { ui.thingMore = e.target.open; } },
    el("summary", {}, icon("expand_more"), el("span", {}, "Details"), el("small", {}, `${short.filter(([k]) => d[k] !== undefined && d[k] !== "").length} filled in`)),
    el("div", { class: "more-body" }, el("div", { class: "two" }, short.map(withActs)), long.map(withActs), outlined("Notes", notes),
      outlined("Inside", select(thingOptions(t.id), t.parent_id ? String(t.parent_id) : "", (v) => save({ parent_id: v ? Number(v) : null }), "Top level")),
      hiddenDefs.length ? el("div", { class: "hidden-fields" }, el("small", {}, "Hidden on this device:"),
        el("div", { class: "chips" }, hiddenDefs.map((def) => chip(def[1], { icon: "visibility", title: `Show ${def[1]} again`, onclick: () => hideField(def[0]) })))) : null)));

  form.append(el("div", { class: "foot" }, el("span"),
    button("text", "Delete", async () => {
      if (!confirm(`Remove ${t.name}? What's inside it moves up a level, and its tasks stay.`)) return;
      if (await act("DELETE", `api/things/${t.id}`, undefined, `Removed ${t.name}`)) { ui.openThingId = null; render(); }
    }, { icon: "delete", cls: "danger" })));

  if (phone) { form.firstChild.after(acts); panel.replaceChildren(head, form); }
  else panel.replaceChildren(head, acts, form);
  panel.classList.toggle("full", phone && !!ui.sheetFull);
  panel.scrollTop = scroll;
}

/* ----- the column menu: rename, type and choices, sort, filter by type, group, hide ----- */

const FILTER_OPS = {
  text: [["contains", "contains"], ["not_contains", "doesn't contain"], ["is", "is"], ["empty", "is empty"], ["not_empty", "isn't empty"]],
  number: [["eq", "="], ["ne", "≠"], ["gt", ">"], ["lt", "<"], ["gte", "≥"], ["lte", "≤"], ["empty", "is empty"], ["not_empty", "isn't empty"]],
  date: [["is", "is"], ["before", "is before"], ["after", "is after"], ["next", "within the next … days"], ["past", "has passed"], ["empty", "is empty"], ["not_empty", "isn't empty"]],
  choice: [["any", "is any of"], ["none", "is none of"], ["empty", "is empty"], ["not_empty", "isn't empty"]],
};
function filterKind(col) { return col.type === "number" ? "number" : col.type === "date" ? "date" : col.type === "choice" ? "choice" : "text"; }
function bpMatch(t, col, f) {
  const raw = bpValue(t, col.key);
  const empty = raw === "" || raw === null || raw === undefined;
  if (f.op === "empty") return empty;
  if (f.op === "not_empty") return !empty;
  const kind = filterKind(col);
  if (kind === "choice") {
    const has = (f.values || []).includes(String(raw));
    return f.op === "any" ? has : !has;
  }
  if (kind === "number") {
    if (empty) return f.op === "ne";
    const a = Number(raw), b = Number(f.value);
    return { eq: a === b, ne: a !== b, gt: a > b, lt: a < b, gte: a >= b, lte: a <= b }[f.op];
  }
  if (kind === "date") {
    if (empty) return false;
    const v = String(raw).slice(0, 10), today = todayIso();
    if (f.op === "past") return v < today;
    if (f.op === "next") return v >= today && v <= addDays(today, Number(f.value) || 0);
    return { is: v === f.value, before: v < f.value, after: v > f.value }[f.op];
  }
  const a = String(raw).toLowerCase(), b = String(f.value || "").toLowerCase();
  return { contains: a.includes(b), not_contains: !a.includes(b), is: a === b }[f.op];
}
function filterText(col, f) {
  const ops = FILTER_OPS[filterKind(col)];
  const word = (ops.find(([k]) => k === f.op) || [, f.op])[1];
  if (f.op === "empty" || f.op === "not_empty" || f.op === "past") return `${col.label} ${word}`;
  if (f.op === "next") return `${col.label} within ${f.value} days`;
  if (f.values) return `${col.label} ${word} ${f.values.join(", ")}`;
  return `${col.label} ${word} ${col.type === "date" && f.value ? shortDate(f.value) : f.value}`;
}

function closeColumnMenu() { const m = $("#col-menu"); if (m) m.remove(); document.removeEventListener("pointerdown", columnMenuAway, true); }
function columnMenuAway(e) { if (!e.target.closest("#col-menu")) closeColumnMenu(); }

function openColumnMenu(col, anchor) {
  closeColumnMenu();
  const p = bpPrefs();
  const kind = filterKind(col);
  const cur = (p.filters || {})[col.key] || {};
  const st = { op: cur.op || FILTER_OPS[kind][0][0], value: cur.value ?? "", values: new Set(cur.values || []) };
  const menu = el("div", { id: "col-menu", class: "col-menu", role: "dialog", "aria-label": `${col.label} column` });
  const keydown = (e) => { if (e.key === "Escape") { e.stopPropagation(); closeColumnMenu(); anchor.focus(); } };
  menu.addEventListener("keydown", keydown);
  const saveName = (v) => {
    const label = v.trim();
    if (label === col.label) return;
    if (col.own) { if (label) act("PATCH", `api/register/fields/${col.key}`, { label }, `Renamed to ${label}`); }
    else act("PATCH", `api/register/columns/${col.key}`, { label }, label ? `Renamed to ${label}` : `Back to ${col.base}`);
  };
  const draw = () => {
    const valueControl = () => {
      if (["empty", "not_empty", "past"].includes(st.op)) return null;
      if (kind === "choice") {
        return el("div", { class: "col-choices" }, (col.choices || []).map((c) => el("label", { class: "fl-row" },
          el("input", { type: "checkbox", checked: st.values.has(c), onchange: (e) => { if (e.target.checked) st.values.add(c); else st.values.delete(c); } }), el("span", {}, c))));
      }
      const type = kind === "number" || st.op === "next" ? "number" : kind === "date" ? "date" : "text";
      return el("input", { type, value: st.value, placeholder: st.op === "next" ? "Days" : "Value", "aria-label": "Filter value",
        oninput: (e) => { st.value = e.target.value; }, onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); apply(); } } });
    };
    const apply = () => {
      const f = { op: st.op };
      if (kind === "choice" && !["empty", "not_empty"].includes(st.op)) { f.values = [...st.values]; if (!f.values.length) return clear(); }
      else if (!["empty", "not_empty", "past"].includes(st.op)) { if (st.value === "") return clear(); f.value = st.value; }
      p.filters = { ...(p.filters || {}), [col.key]: f };
      closeColumnMenu(); render();
    };
    const clear = () => { if (p.filters) delete p.filters[col.key]; closeColumnMenu(); render(); };
    const sortBy = (dir) => { p.sort = { key: col.key, dir }; bpSave(); closeColumnMenu(); render(); };
    const nameInput = el("input", { value: col.label, maxlength: "60", "aria-label": "Column name",
      onchange: (e) => saveName(e.target.value), onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); e.target.blur(); } } });
    menu.replaceChildren(
      el("div", { class: "cm-sec" }, outlined("Column name", nameInput),
        !col.own && col.label !== col.base ? button("text", `Back to “${col.base}”`, () => { saveName(""); closeColumnMenu(); }, { icon: "undo" }) : null,
        col.own ? outlined("Type", select([["text", "Text"], ["longtext", "Long text"], ["number", "Number"], ["date", "Date"], ["url", "Link"], ["select", "Single choice"]],
          col.fieldType, (v) => act("PATCH", `api/register/fields/${col.key}`, { type: v }).then(() => { closeColumnMenu(); })))
          : el("small", { class: "cm-note" }, `${{ text: "Text", number: "Number", date: "Date", choice: "Choice", url: "Link", longtext: "Long text" }[col.type || "text"] || "Text"} · built in`),
        col.own && col.fieldType === "select" ? outlined("Choices, separated by commas", el("input", { value: (col.choices || []).join(", "),
          onchange: (e) => act("PATCH", `api/register/fields/${col.key}`, { choices: e.target.value }, "Choices saved") })) : null),
      el("div", { class: "cm-sec cm-row" },
        button("text", kind === "number" ? "1 → 9" : kind === "date" ? "Oldest first" : "A → Z", () => sortBy(1), { icon: "arrow_upward" }),
        button("text", kind === "number" ? "9 → 1" : kind === "date" ? "Newest first" : "Z → A", () => sortBy(-1), { icon: "arrow_downward" })),
      el("div", { class: "cm-sec" }, el("span", { class: "label" }, "Filter"),
        select(FILTER_OPS[kind], st.op, (v) => { st.op = v; draw(); }),
        valueControl(),
        el("div", { class: "cm-row" }, button("tonal", "Apply", apply, { icon: "filter_list" }), cur.op ? button("text", "Clear", clear) : null)),
      el("div", { class: "cm-sec cm-row" },
        col.key !== "name" && col.key !== "notes" ? button("text", p.group === `col:${col.key}` ? "Stop grouping" : "Group by this",
          () => { p.group = p.group === `col:${col.key}` ? "none" : `col:${col.key}`; bpSave(); closeColumnMenu(); render(); }, { icon: "view_kanban" }) : null,
        col.fixed ? null : button("text", "Hide", () => { p.hidden = [...p.hidden, col.key]; bpSave(); closeColumnMenu(); render(); }, { icon: "visibility" }),
        col.own ? button("text", "Delete field", async () => {
          if (!confirm(`Delete the ${col.label} field? Values typed in it are kept, hidden.`)) return;
          closeColumnMenu(); await act("DELETE", `api/register/fields/${col.key}`, undefined, `Deleted ${col.label}`);
        }, { icon: "delete", cls: "danger" }) : null));
  };
  draw();
  document.body.append(menu);
  const r = anchor.getBoundingClientRect();
  const w = Math.min(320, window.innerWidth - 16);
  menu.style.width = `${w}px`;
  menu.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`;
  menu.style.top = `${Math.min(r.bottom + 4, window.innerHeight - 120)}px`;
  menu.style.maxHeight = `${window.innerHeight - Math.min(r.bottom + 4, window.innerHeight - 120) - 12}px`;
  setTimeout(() => { document.addEventListener("pointerdown", columnMenuAway, true); const f = menu.querySelector("input"); if (f) f.focus(); }, 0);
}

/* ----- the floor map, inside the Blueprint: the Floor Map app's page, linked to places by room ----- */

const MAP_ROOMS = [["garage", "Garage"], ["wc", "WC"], ["laundry", "Laundry"], ["kitchen", "Kitchen"], ["lounge", "Lounge and meals"],
  ["bath", "Bathroom"], ["hall", "Landing"], ["cosy", "Cosy"], ["bedroom", "Bedroom"]];

/* The map lives outside the view, so it isn't reloaded every time Stimworld redraws. */
function showFloorMap(on) {
  const host = $("#fm-host");
  if (!host) return;
  if (on && !host.firstChild) {
    host.append(el("iframe", { id: "fm-frame", title: "Floor map", src: "/local/floor_map/index.html?embed=stimworld", loading: "lazy",
      allow: "fullscreen" }),
    el("p", { class: "fm-note" }, "The map comes from the Floor Map app. Pick a room on it to open that place here."));
  }
  host.hidden = !on;
  document.body.classList.toggle("fm-on", !!on);
}

/* the room on the map for a place or thing: its own, or the nearest place it's in that has one */
function mapRoomOf(id) {
  for (let t = thingById(id), n = 0; t && n < 20; t = thingById(t.parent_id), n++) {
    if (t.details && t.details.map_room) return t.details.map_room;
  }
  return null;
}
function pointMapAt(id) {
  const f = $("#fm-frame");
  if (!f || $("#fm-host").hidden) return;
  try { f.contentWindow.postMessage({ type: "floor-map:show-room", room: mapRoomOf(id) }, location.origin); } catch { /* not loaded yet */ }
}

window.addEventListener("message", (e) => {
  if (e.origin !== location.origin || !e.data || e.data.type !== "floor-map:room" || !S) return;
  if (!e.data.room) return;
  const t = reg().things.find((x) => x.details && x.details.map_room === e.data.room);
  if (t) { ui.openId = null; ui.openThingId = t.id; render(); }
  else toast(`No place is linked to ${e.data.name || "that room"} yet. Open a room here and set its Room on the floor map.`);
});

/* ----- saved views: a named way of looking at the Blueprint, kept in Stimworld for every device ----- */

function viewSetupNow() {
  const p = bpPrefs();
  return { mode: ui.bpMode || "tree", wish: !!ui.bpWish, search: ui.bpFilter || "",
    table: { order: p.order, hidden: p.hidden, sort: p.sort, group: p.group, filters: p.filters || {} } };
}
function applyView(v) {
  const s = v.setup || {};
  ui.bpViewId = v.id;
  ui.bpMode = s.mode || "tree";
  ui.bpWish = !!s.wish;
  ui.bpFilter = s.search || "";
  if (s.table) ui.bpTable = { ...bpPrefs(), ...JSON.parse(JSON.stringify(s.table)) };
  bpSave();
  try { localStorage.setItem("sw-bp-mode", ui.bpMode); } catch { /* fine */ }
  render();
}
function viewChanged() {
  const v = (reg().views || []).find((x) => x.id === ui.bpViewId);
  return v ? JSON.stringify(v.setup || {}) !== JSON.stringify(viewSetupNow()) : false;
}
function viewsButton() {
  const v = (reg().views || []).find((x) => x.id === ui.bpViewId);
  return el("button", { type: "button", class: `chip state${v ? " on" : ""}`, "aria-haspopup": "dialog", title: "Saved views",
    onclick: (e) => openViewsMenu(e.currentTarget) }, icon("bookmarks"), v ? `${v.name}${viewChanged() ? " •" : ""}` : "Views", icon("keyboard_arrow_down"));
}
function openViewsMenu(anchor) {
  closeColumnMenu();
  const menu = el("div", { id: "col-menu", class: "col-menu", role: "dialog", "aria-label": "Saved views" });
  menu.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); closeColumnMenu(); anchor.focus(); } });
  const views = reg().views || [];
  const name = el("input", { placeholder: "Name this view", maxlength: "60", "aria-label": "New view name",
    onkeydown: (e) => { if (e.key === "Enter") { e.preventDefault(); saveNew(); } } });
  const saveNew = async () => {
    if (!name.value.trim()) { toast("Give the view a name"); return; }
    const res = await act("POST", "api/register/views", { name: name.value, setup: viewSetupNow() }, `Saved ${name.value.trim()}`);
    if (res && res.view) { ui.bpViewId = res.view.id; render(); }
    closeColumnMenu();
  };
  const current = views.find((x) => x.id === ui.bpViewId);
  menu.append(
    el("div", { class: "cm-sec" }, el("span", { class: "label" }, "Saved views"),
      views.length ? el("ul", { class: "view-list" }, views.map((v) => el("li", { class: v.id === ui.bpViewId ? "on" : "" },
        el("button", { type: "button", class: "linkish", onclick: () => { closeColumnMenu(); applyView(v); } },
          icon(v.id === ui.bpViewId ? "check" : "bookmark"), v.name, el("small", {}, { tree: "Tree", table: "Table", map: "Map" }[(v.setup || {}).mode] || "")),
        iconButton("edit", `Rename ${v.name}`, async () => {
          const n = prompt("New name for this view", v.name);
          if (n && n.trim()) await act("PATCH", `api/register/views/${v.id}`, { name: n }, "Renamed");
          closeColumnMenu();
        }),
        iconButton("delete", `Delete ${v.name}`, async () => {
          if (!confirm(`Delete the view ${v.name}?`)) return;
          if (ui.bpViewId === v.id) ui.bpViewId = null;
          await act("DELETE", `api/register/views/${v.id}`, undefined, `Deleted ${v.name}`); closeColumnMenu();
        })))) : el("small", { class: "cm-note" }, "Set up the Blueprint the way you like (tree, table or map, filters, sort, grouping, columns), then save it here.")),
    current ? el("div", { class: "cm-sec cm-row" },
      button("tonal", `Update ${current.name}`, async () => { await act("PATCH", `api/register/views/${current.id}`, { setup: viewSetupNow() }, `Updated ${current.name}`); closeColumnMenu(); },
        { icon: "check", disabled: !viewChanged() }),
      button("text", "Leave this view", () => { ui.bpViewId = null; closeColumnMenu(); render(); })) : null,
    el("div", { class: "cm-sec" }, el("span", { class: "label" }, "Save what you see now"), name,
      el("div", { class: "cm-row" }, button("tonal", "Save view", saveNew, { icon: "bookmark" }))));
  document.body.append(menu);
  const r = anchor.getBoundingClientRect();
  const w = Math.min(320, window.innerWidth - 16);
  menu.style.width = `${w}px`;
  menu.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`;
  menu.style.top = `${r.bottom + 4}px`;
  menu.style.maxHeight = `${window.innerHeight - r.bottom - 12}px`;
  setTimeout(() => document.addEventListener("pointerdown", columnMenuAway, true), 0);
}

/* ----- rules: when something happens, add a task ----- */

const RULE_WHEN = [["warranty", "A warranty is about to end"], ["task_done", "A task is completed"], ["lent", "Something is lent"], ["status", "A thing's status changes"]];
const RULE_PRESETS = [
  { label: "Warranty reminder", rule: { name: "Warranty reminder", when: "warranty", days_before: 30, task: { title: "Warranty for {thing} ends {date}", in: 0, unit: "days", importance: "high" } } },
  { label: "Repeat a task", rule: { name: "Repeat yearly", when: "task_done", match: { title: "Prune" }, task: { copy: true, in: 1, unit: "years" } } },
  { label: "Get lent things back", rule: { name: "Get it back", when: "lent", task: { title: "Get {thing} back from {person}", in: 2, unit: "weeks" } } },
  { label: "List things to sell", rule: { name: "Selling", when: "status", match: { status: "sell" }, task: { title: "List {thing} for sale", in: 3, unit: "days" } } },
];
function ruleSentence(r) {
  const where = r.match && r.match.where && thingById(r.match.where) ? ` at ${thingById(r.match.where).name}` : "";
  const when = {
    warranty: `When a warranty${where} ends within ${r.days_before} days`,
    task_done: `When a task${r.match && r.match.title ? ` with “${r.match.title}”` : ""}${where} is completed`,
    lent: `When something${where} is lent`,
    status: `When something${where} becomes ${THING_STATUS[(r.match || {}).status] || "…"}`,
  }[r.when];
  const t = r.task || {};
  const due = t.in ? `, due ${t.in} ${t.in === 1 ? t.unit.replace(/s$/, "") : t.unit} later` : r.when === "warranty" ? ", due the day it ends" : ", due that day";
  return `${when}, add ${t.copy ? "the same task again" : `“${t.title}”`}${due}.`;
}
function openRulesDialog() {
  let dlg = $("#rules-dialog");
  if (!dlg) { dlg = el("dialog", { id: "rules-dialog", class: "wizard", "aria-labelledby": "rules-title" }); document.body.append(dlg); }
  let edit = null;  // the rule being written, or null for the list
  const draw = () => {
    const rules = S.rules || [];
    let body;
    if (!edit) {
      body = el("div", { class: "wizard-body" },
        el("p", {}, "Rules add tasks for you when something happens. Each one adds a task once per occasion."),
        rules.length ? el("ul", { class: "rule-list" }, rules.map((r) => el("li", {},
          el("label", { class: "m3-switch", title: r.on ? "On" : "Off" },
            el("input", { type: "checkbox", role: "switch", checked: r.on, "aria-label": `${r.name} on`,
              onchange: async (e) => { await act("PATCH", `api/rules/${r.id}`, { on: e.target.checked }, e.target.checked ? `${r.name} is on` : `${r.name} is off`); draw(); } }),
            el("span", { class: "track" }), el("span", { class: "handle" })),
          el("div", { class: "rule-t" }, el("b", {}, r.name), el("small", {}, ruleSentence(r))),
          iconButton("edit", `Edit ${r.name}`, () => { edit = JSON.parse(JSON.stringify(r)); draw(); }),
          iconButton("delete", `Delete ${r.name}`, async () => { if (confirm(`Delete the rule ${r.name}?`)) { await act("DELETE", `api/rules/${r.id}`, undefined, `Deleted ${r.name}`); draw(); } })))) : null,
        el("div", { class: "group" }, el("span", { class: "label" }, "Add a rule"),
          el("div", { class: "chips" }, RULE_PRESETS.map((p) => chip(p.label, { icon: "add", onclick: () => { edit = JSON.parse(JSON.stringify(p.rule)); draw(); } })),
            chip("Start from scratch", { icon: "add", onclick: () => { edit = { name: "", when: "task_done", match: {}, task: { title: "", in: 0, unit: "days" } }; draw(); } }))));
    } else {
      const r = edit;
      r.match = r.match || {}; r.task = r.task || {};
      const places = thingOptions();
      body = el("div", { class: "wizard-body" },
        outlined("Name", el("input", { value: r.name || "", maxlength: "80", oninput: (e) => { r.name = e.target.value; } })),
        outlined("When", select(RULE_WHEN, r.when, (v) => { r.when = v; draw(); })),
        r.when === "warranty" ? outlined("Days before it ends", el("input", { type: "number", min: "0", max: "365", value: r.days_before ?? 30, oninput: (e) => { r.days_before = e.target.value; } })) : null,
        r.when === "task_done" ? outlined("Only tasks with these words (optional)", el("input", { value: r.match.title || "", oninput: (e) => { r.match.title = e.target.value; } })) : null,
        r.when === "status" ? outlined("Becomes", select(Object.entries(THING_STATUS), r.match.status || "sell", (v) => { r.match.status = v; })) : null,
        outlined("Only at or inside (optional)", select(places, r.match.where ? String(r.match.where) : "", (v) => { r.match.where = v ? Number(v) : null; }, "Anywhere")),
        r.when === "task_done" ? switchRow("Add the same task again (a repeat)", !!r.task.copy, (v) => { r.task.copy = v; draw(); }) : null,
        r.task.copy && r.when === "task_done" ? null : outlined("Task to add", el("input", { value: r.task.title || "", maxlength: "200", placeholder: " ",
          oninput: (e) => { r.task.title = e.target.value; } })),
        r.task.copy && r.when === "task_done" ? null : el("small", { class: "conn-help" }, "You can use {thing}, {place}, {date}, {person} and {title}; they're filled in for you."),
        el("div", { class: "two" },
          outlined(r.when === "warranty" ? "Due after it ends" : "Due after", el("input", { type: "number", min: "0", max: "1000", value: r.task.in ?? 0, oninput: (e) => { r.task.in = e.target.value; } })),
          outlined("Unit", select([["days", "Days"], ["weeks", "Weeks"], ["months", "Months"], ["years", "Years"]], r.task.unit || "days", (v) => { r.task.unit = v; }))),
        el("div", { class: "two" },
          outlined("Stream", select(S.streams.filter((x) => !x.archived).map((x) => [String(x.id), x.name]), r.task.stream ? String(r.task.stream) : "", (v) => { r.task.stream = v ? Number(v) : null; }, "Home default")),
          outlined("Importance", select([["normal", "Normal"], ["high", "High"], ["critical", "Critical"], ["low", "Low"]], r.task.importance || "normal", (v) => { r.task.importance = v; }))),
        el("p", { class: "conn-explain" }, ruleSentence({ ...r, days_before: r.days_before ?? 30, task: { ...r.task, in: Number(r.task.in) || 0, unit: r.task.unit || "days" } })));
    }
    const foot = edit ? el("div", { class: "wizard-foot" },
      button("text", "Back", () => { edit = null; draw(); }, { icon: "arrow_back" }), el("span", { class: "spacer" }),
      button("filled", edit.id ? "Save rule" : "Add rule", async () => {
        if (!edit.name || !edit.name.trim()) { toast("Give the rule a name"); return; }
        const res = edit.id ? await act("PATCH", `api/rules/${edit.id}`, edit) : await act("POST", "api/rules", edit);
        if (res) { toast(res.made ? `Saved. It added ${res.made} task${res.made === 1 ? "" : "s"} now.` : "Saved"); edit = null; draw(); }
      }, { icon: "check" })) : null;
    dlg.replaceChildren(el("div", { class: "wizard-head" }, el("h2", { id: "rules-title" }, edit ? (edit.id ? `Edit ${edit.name}` : "New rule") : "Rules"),
      iconButton("close", "Close", () => dlg.close())), ...[body, foot].filter(Boolean));
  };
  draw();
  if (!dlg.open) dlg.showModal();
}

/* ----- pinned fields: per device, the details you check most sit at the top of a place or thing ----- */

function fieldPrefs() {
  if (!ui.fieldPrefs) {
    try { ui.fieldPrefs = JSON.parse(localStorage.getItem("sw-thing-fields") || "null"); } catch { ui.fieldPrefs = null; }
    ui.fieldPrefs = { pinned: [], hidden: [], ...(ui.fieldPrefs || {}) };
  }
  return ui.fieldPrefs;
}
function saveFieldPrefs() { try { localStorage.setItem("sw-thing-fields", JSON.stringify(ui.fieldPrefs)); } catch { /* fine */ } renderPanelForce(); }
function pinField(k) { const p = fieldPrefs(); p.pinned = p.pinned.includes(k) ? p.pinned.filter((x) => x !== k) : [...p.pinned, k]; p.hidden = p.hidden.filter((x) => x !== k); saveFieldPrefs(); }
function hideField(k) { const p = fieldPrefs(); p.hidden = p.hidden.includes(k) ? p.hidden.filter((x) => x !== k) : [...p.hidden, k]; p.pinned = p.pinned.filter((x) => x !== k); saveFieldPrefs(); }
function moveField(k, dir) {
  const p = fieldPrefs(); const i = p.pinned.indexOf(k); const j = i + dir;
  if (i < 0 || j < 0 || j >= p.pinned.length) return;
  [p.pinned[i], p.pinned[j]] = [p.pinned[j], p.pinned[i]]; saveFieldPrefs();
}
