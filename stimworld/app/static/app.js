"use strict";
/* Stimworld: plain view.
   One state from the server (GET api/state), redrawn on every change. Open screens hear about
   changes on api/stream. Unsaved edits in the task panel survive redraws. */

let S = null;                     // the state from the server
let skew = 0;                     // server clock minus ours, ms
const ui = {
  view: "today",
  openId: null,
  drafts: {},                     // item id -> {field: value} not yet saved
  quickCtx: localStorage.getItem("sw.quickCtx") || "home",
  filter: "all",
  search: "",
  showAll: {},                    // stream id -> show every item
};
const MARKERS = [["focus", "Focus"], ["in_progress", "In progress"], ["waiting", "Waiting"],
                 ["watching", "Watching"], ["ongoing", "Ongoing"]];
const IMPORTANCE = [["critical", "Critical"], ["high", "High"], ["normal", "Normal"], ["low", "Low"]];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const STREAM_LIMIT = 12;

/* ================= helpers ================= */

function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "style" && typeof v === "object") Object.assign(node.style, v);
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k === "html") node.innerHTML = v;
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
const ICONS = {
  play: '<path d="M7 5l12 7-12 7z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1.5"/>',
  skip: '<path d="M6 5l9 7-9 7zM18 5v14"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M10 2h4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
};
function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = ICONS[name];
  return svg;
}
function iconButton(name, label, onclick, cls = "") {
  return el("button", { type: "button", class: `icon-btn ${cls}`, title: label, "aria-label": label, onclick }, icon(name));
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

/* Run a change, take the fresh state it returns, report errors in the toast. */
async function act(method, path, body, ok) {
  try {
    const data = await api(method, path, body);
    if (data && data.items) setState(data);
    if (ok) toast(typeof ok === "function" ? ok(data) : ok);
    return data;
  } catch (err) {
    toast(err.message, true);
    throw err;
  }
}

let toastTimer = null;
function toast(text, error = false) {
  if (!text) return;
  const t = $("#toast");
  t.textContent = text;
  t.className = `toast show${error ? " error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = "toast"; }, error ? 6000 : 2600);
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
  if (item.status === "done") return item.completed_at >= `${todayIso()}T00:00`;  // today's done stays, greyed
  if (f === "all") return true;
  if (f === "today") return item.today;
  return !!item[f];
}
function matchesSearch(item) {
  const q = ui.search.trim().toLowerCase();
  return !q || item.title.toLowerCase().includes(q) || (item.description || "").toLowerCase().includes(q);
}
function visibleItems() {
  return S.items.filter((i) => inContext(i) && matchesFilter(i) && matchesSearch(i));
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

/* ================= top bar ================= */

function renderSwitch() {
  const box = $("#switch");
  const ctx = S.context;
  document.body.dataset.context = ctx.context;
  const pill = el("div", { class: "pill" });
  box.replaceChildren(pill);
  const opts = [["home", "Home", "h"], ["work", "Work", "w"], ["both", "Both", "b"]];
  for (const [value, label, key] of opts) {
    pill.append(el("button", {
      type: "button", role: "radio", "aria-checked": String(ctx.context === value), "data-value": value,
      title: `${label} (${key.toUpperCase()})`,
      onclick: () => act("POST", "api/context", { context: value }),
    }, label));
  }
  const thumb = el("span", { class: "thumb", "aria-hidden": "true" });
  pill.prepend(thumb);
  requestAnimationFrame(() => {
    const on = pill.querySelector('[aria-checked="true"]');
    if (on) { thumb.style.left = `${on.offsetLeft}px`; thumb.style.width = `${on.offsetWidth}px`; }
  });
  const note = el("div", { class: "switch-note" },
    ctx.manual ? `Chosen by hand. Auto would show ${label(ctx.auto)}.` : `Auto: ${ctx.reason.toLowerCase()}`);
  if (ctx.manual) note.append(el("button", { type: "button", onclick: () => act("POST", "api/context", { context: "auto" }) }, "Back to auto"));
  box.append(note);
}
function label(ctx) { return { home: "Home", work: "Work", both: "Both" }[ctx] || ctx; }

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
  document.body.dataset.break = String(t.status === "running" && (t.phase === "short_break" || t.phase === "long_break"));
  box.replaceChildren();
  if (t.status === "idle") {
    box.append(
      el("button", { type: "button", class: "primary", onclick: () => startTimer("pomodoro"), title: "Start a pomodoro (P)" },
        "Start pomodoro"),
      iconButton("timer", "Start a plain timer", () => startTimer("timer")),
    );
    return;
  }
  const item = timerItem();
  const dots = el("span", { class: "dots", "aria-label": `Round ${t.round} of ${t.rounds}` });
  if (t.mode === "pomodoro") for (let i = 1; i <= t.rounds; i++) dots.append(el("i", { class: i <= t.round ? "on" : "" }));
  let heading = t.phase_name;
  if (t.status === "paused") heading += ", paused";
  if (t.status === "waiting") heading = t.next === "focus" ? "Break's over" : "Focus round done";
  box.append(el("div", { class: "what" },
    el("span", {}, heading, t.mode === "pomodoro" ? dots : null),
    el("small", {}, item ? item.title : (t.intent || (t.mode === "pomodoro" ? "No task chosen" : "General")))));
  if (t.status !== "waiting") box.append(el("span", { class: "clock", id: "clock" }, clock(timerRemaining())));
  if (t.status === "running") box.append(iconButton("pause", "Pause", () => act("POST", "api/timer/pause")));
  if (t.status === "paused") box.append(iconButton("play", "Resume", () => act("POST", "api/timer/resume")));
  if (t.status === "waiting") {
    box.append(el("button", { type: "button", class: "primary", onclick: () => act("POST", "api/timer/next") },
      t.next === "focus" ? "Start focus" : `Start ${t.next === "long_break" ? "long" : "short"} break`));
  }
  if (t.mode === "pomodoro" && t.status !== "waiting") box.append(iconButton("skip", "Skip to the next phase", () => act("POST", "api/timer/skip")));
  box.append(iconButton("stop", "Stop", () => act("POST", "api/timer/stop", undefined, "Timer stopped")));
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
  b.textContent = `Undo: ${S.undo.label}`;
  b.title = "Undo (Ctrl+Z)";
}

function renderQuickCtx() {
  const box = $("#quick-ctx");
  const both = S.context.context === "both";
  box.hidden = !both;
  if (!both) return;
  box.replaceChildren(...["home", "work"].map((c) => el("button", {
    type: "button", "aria-pressed": String(ui.quickCtx === c), title: `New tasks go to ${label(c)}`,
    onclick: () => { ui.quickCtx = c; localStorage.setItem("sw.quickCtx", c); renderQuickCtx(); },
  }, label(c))));
}

/* ================= rows ================= */

function itemMeta(item) {
  const bits = [];
  if (item.importance === "critical") bits.push(el("span", { class: "crit" }, "Critical"));
  if (item.importance === "high") bits.push(el("span", { class: "high" }, "High"));
  if (item.carried) bits.push(el("span", { class: "carried" }, `Carried over ×${item.carried}`));
  else if (item.planned_day && item.status === "open" && item.planned_day !== todayIso()) bits.push(el("span", {}, dayName(item.planned_day)));
  if (item.overdue) bits.push(el("span", { class: "overdue" }, `Due ${dayName(item.due.slice(0, 10))}`));
  else if (item.due && item.status === "open") bits.push(el("span", {}, `Due ${dayName(item.due.slice(0, 10))}`));
  if (item.waiting) bits.push(el("span", {}, "Waiting"));
  if (item.ongoing) bits.push(el("span", {}, "Ongoing"));
  if (ui.view === "today" || item.streams.length > 1) {
    for (const sid of item.streams) {
      const s = streamById(sid);
      if (s) bits.push(el("span", { class: "chip" }, el("i", { style: { background: s.color } }), s.name));
    }
  }
  if (duration(item.seconds)) bits.push(el("span", { title: "Time logged" }, duration(item.seconds)));
  if (item.source === "ha_todo") bits.push(el("span", { title: item.todo_entity }, item.syncing ? "Sending to list…" : "On HA list"));
  return bits.length ? el("div", { class: "meta" }, bits) : null;
}

function row(item, opts = {}) {
  const timing = S.timer.status !== "idle" && S.timer.item_id === item.id;
  const li = el("li", {
    class: `row${item.status === "done" ? " done" : ""}${item.focus ? " focus" : ""}${ui.openId === item.id ? " selected" : ""}${timing ? " timing" : ""}`,
    "data-id": item.id, "data-rail": rail(item), tabindex: "0",
    draggable: opts.drag && item.status === "open" ? "true" : null,
    onclick: (e) => {
      if (e.target.closest("button")) return;
      if ((e.ctrlKey || e.metaKey) && item.link) { window.open(item.link, "_blank", "noopener"); return; }
      openPanel(item.id);
    },
    onkeydown: (e) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === "Enter") openPanel(item.id);
      if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); nudge(item, e.key === "ArrowUp" ? -1 : 1, e.currentTarget); }
    },
  },
  el("span", { class: "rail" }),
  el("button", {
    type: "button", class: "check", "aria-label": item.status === "done" ? `Restore ${item.title}` : `Complete ${item.title}`,
    onclick: () => item.status === "done"
      ? act("POST", `api/items/${item.id}/reopen`, undefined, "Restored")
      : act("POST", `api/items/${item.id}/complete`, undefined, `Completed ${item.title}`),
  }, icon("check")),
  el("div", { class: "body" }, el("div", { class: "title" }, item.title), itemMeta(item)),
  item.status === "open" && !opts.noTimer
    ? iconButton(timing ? "pause" : "play", timing ? "Timer running on this" : "Start a pomodoro on this",
      () => timing ? act("POST", "api/timer/pause") : startTimer("pomodoro", item.id), "go ghost")
    : el("span"));
  if (opts.drag) dragRow(li, item);
  return li;
}

/* Drag to reorder: drop a row onto another to put it just before that one. */
let dragId = null;
function dragRow(li, item) {
  li.addEventListener("dragstart", (e) => { dragId = item.id; li.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; });
  li.addEventListener("dragend", () => { dragId = null; li.classList.remove("dragging"); });
  li.addEventListener("dragover", (e) => { if (dragId && dragId !== item.id) { e.preventDefault(); li.classList.add("drop-before"); } });
  li.addEventListener("dragleave", () => li.classList.remove("drop-before"));
  li.addEventListener("drop", (e) => {
    e.preventDefault();
    li.classList.remove("drop-before");
    if (dragId && dragId !== item.id) act("POST", "api/order", { item_id: dragId, before_id: item.id });
  });
}
function nudge(item, dir, li) {
  const list = li.parentElement;
  const rows = [...list.querySelectorAll(".row")].filter((r) => !r.classList.contains("done"));
  const i = rows.indexOf(li);
  const target = rows[i + dir];
  if (!target) return;
  const body = dir < 0 ? { item_id: item.id, before_id: Number(target.dataset.id) } : { item_id: item.id, after_id: Number(target.dataset.id) };
  act("POST", "api/order", body).then(() => {
    const again = document.querySelector(`.row[data-id="${item.id}"]`);
    if (again) again.focus();
  });
}

/* ================= views ================= */

function render() {
  if (!S) return;
  const display = ui.view === "display";
  document.body.classList.toggle("display", display);
  for (const a of document.querySelectorAll(".tabs a")) a.setAttribute("aria-selected", String(a.dataset.view === ui.view));
  renderSwitch();
  renderTimer();
  renderUndo();
  renderQuickCtx();
  const view = $("#view");
  const keep = view.scrollTop;
  if (ui.view === "settings") {
    if (!settingsBusy()) renderSettings(view);
  } else {
    view.replaceChildren(ui.view === "streams" ? viewStreams() : ui.view === "display" ? viewDisplay() : viewToday());
  }
  view.scrollTop = keep;
  renderPanel();
}

function viewToday() {
  const items = visibleItems();
  const open = items.filter((i) => i.status === "open");
  const showDone = ui.filter === "done";
  const today = open.filter((i) => i.today);
  const carried = today.filter((i) => i.carried);
  const planned = today.filter((i) => !i.carried);
  const focus = planned.filter((i) => i.focus);
  const rest = planned.filter((i) => !i.focus);
  const done = items.filter((i) => i.status === "done");
  const upcoming = open.filter((i) => !i.today && i.planned_day && i.planned_day <= addDays(todayIso(), 6));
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
      el("span", { class: "sub" }, `${label(S.context.context)}: ${counts.join(", ")}`)));
  if (showDone) {
    frag.append(section("Completed in the last week", done, "Nothing completed in the last week yet."));
    return frag;
  }
  if (!today.length && !done.length) {
    frag.append(el("p", { class: "empty" }, "Nothing planned for today. Add a task above with ", el("b", {}, "today"),
      " at the end, or open Streams and mark something as Focus."));
  }
  if (focus.length) frag.append(section("Focus", focus));
  if (carried.length) frag.append(section("Carried over", carried));
  if (rest.length) frag.append(section(focus.length ? "Also today" : "Today", rest));
  if (done.length) frag.append(section("Done today", done));
  if (upcoming.length) frag.append(section("Coming up this week", upcoming));
  return frag;
}

function section(title, items, empty) {
  const box = el("div", {}, el("h3", {}, title));
  if (!items.length) box.append(el("p", { class: "empty" }, empty || "Nothing here."));
  else box.append(el("ul", { class: "list" }, items.map((i) => row(i))));
  return box;
}

function viewStreams() {
  const items = visibleItems();
  const ctx = S.context.context;
  const groups = ctx === "both" ? ["home", "work"] : [ctx];
  const frag = el("div");
  for (const g of groups) {
    const streams = S.streams.filter((s) => s.context === g && !s.archived);
    if (ctx === "both") frag.append(el("h2", { class: `group-name ${g}` }, label(g)));
    const board = el("div", { class: "board" });
    for (const s of streams) board.append(streamColumn(s, items));
    frag.append(board);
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
  const col = el("section", { class: "stream", style: { "--stream": s.color }, "aria-label": s.name,
    oncontextmenu: (e) => { e.preventDefault(); addInStream(s); } },
  el("header", {},
    el("h3", {}, s.name),
    el("span", { class: "count" }, open.length ? `${open.length} open` : ""),
    el("button", { type: "button", class: "ghost", title: `Add a task to ${s.name}`, "aria-label": `Add a task to ${s.name}`,
      onclick: () => addInStream(s) }, "+")));
  if (s.todo_entity) {
    const st = (S.todo_status || {})[s.todo_entity];
    col.append(el("div", { class: `linked${st && !st.ok ? " bad" : ""}` },
      st && !st.ok ? st.error : `Kept in step with ${s.todo_entity}`));
  }
  const list = el("ul", { class: "list" }, shown.map((i) => row(i, { drag: true })), done.map((i) => row(i)));
  col.append(list);
  if (!open.length && !done.length) col.append(el("p", { class: "empty" }, "Nothing open."));
  if (open.length > STREAM_LIMIT) {
    col.append(el("button", { type: "button", class: "ghost more",
      onclick: () => { ui.showAll[s.id] = !all; render(); } }, all ? "Show fewer" : `${open.length - STREAM_LIMIT} more`));
  }
  return col;
}

function addInStream(s) {
  const input = $("#quick-input");
  const tag = `#${s.key}`;
  if (!input.value.includes(tag)) input.value = `${input.value.trim()} ${tag} `.trimStart();
  input.focus();
  previewQuick();
}

function viewDisplay() {
  const items = S.items.filter((i) => inContext(i));
  const today = items.filter((i) => i.today);
  const done = items.filter((i) => i.status === "done" && i.completed_at >= `${todayIso()}T00:00`);
  const t = S.timer;
  const side = el("div", { class: "side" });
  if (t.status === "idle") {
    side.append(el("div", { class: "phase" }, "No timer running"),
      el("button", { type: "button", class: "primary", onclick: () => startTimer("pomodoro") }, "Start pomodoro"));
  } else {
    const item = timerItem();
    side.append(
      t.status === "waiting" ? el("div", { class: "clock" }, "–") : el("div", { class: "clock", id: "clock" }, clock(timerRemaining())),
      el("div", { class: "phase" }, t.status === "waiting" ? (t.next === "focus" ? "Break's over" : "Round done") : t.phase_name,
        item ? `: ${item.title}` : ""),
      t.status === "waiting"
        ? el("button", { type: "button", class: "primary", onclick: () => act("POST", "api/timer/next") }, t.next === "focus" ? "Start focus" : "Start break")
        : el("button", { type: "button", onclick: () => act("POST", `api/timer/${t.status === "running" ? "pause" : "resume"}`) }, t.status === "running" ? "Pause" : "Resume"));
  }
  return el("div", { class: "wall" },
    el("div", {},
      el("div", { class: "now", id: "wall-clock" }, now().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })),
      el("div", { class: "ctx" }, `${label(S.context.context)}, ${today.length} to do today`),
      today.length ? el("ul", { class: "list" }, today.map((i) => row(i, { noTimer: true })), done.map((i) => row(i, { noTimer: true })))
        : el("p", { class: "empty" }, "All clear for today.")),
    side,
    el("a", { class: "exit", href: "#/today" }, "Leave wall view"));
}

/* ================= panel ================= */

function openPanel(id) {
  ui.openId = id;
  render();
  const t = document.querySelector("#panel .title-input");
  if (t && !ui.drafts[id]) t.blur();
}
function closePanel() {
  if (ui.openId && dirty(ui.openId) && !confirm("Close without saving your changes?")) return;
  if (ui.openId) delete ui.drafts[ui.openId];
  ui.openId = null;
  render();
}
function draft(id) { return ui.drafts[id] || (ui.drafts[id] = {}); }
function dirty(id) { return ui.drafts[id] && Object.keys(ui.drafts[id]).length > 0; }
function val(item, field) {
  const d = ui.drafts[item.id];
  return d && field in d ? d[field] : item[field];
}
function setDraft(item, field, value) {
  const d = draft(item.id);
  const base = item[field];
  if (JSON.stringify(value ?? "") === JSON.stringify(base ?? "")) delete d[field];
  else d[field] = value;
  const save = document.getElementById("save");
  if (save) save.disabled = !dirty(item.id);
}

function panelEditing() {
  const a = document.activeElement;
  return a && a.closest && a.closest("#panel") && a.matches("input, textarea, select");
}

function renderPanel() {
  const panel = $("#panel");
  const item = ui.openId ? S.items.find((i) => i.id === ui.openId) : null;
  if (!item) {
    if (ui.openId) { ui.openId = null; }
    panel.hidden = true;
    document.body.classList.remove("panel-open");
    return;
  }
  if (panelEditing() && panel.dataset.id === String(item.id)) { panel.dataset.stale = "1"; return; }
  panel.dataset.id = item.id;
  panel.dataset.stale = "";
  panel.hidden = false;
  document.body.classList.add("panel-open");
  const timing = S.timer.status !== "idle" && S.timer.item_id === item.id;
  const open = item.status === "open";

  const markers = el("div", { class: "line markers" }, MARKERS.map(([m, text]) => el("button", {
    type: "button", "data-m": m, "aria-pressed": String(!!item[m]), disabled: !open,
    onclick: () => act("POST", `api/items/${item.id}/markers`, { [m]: !item[m] }),
  }, text)));

  const actions = el("div", { class: "actions" },
    el("div", { class: "line" },
      open
        ? el("button", { type: "button", class: "primary", onclick: () => act("POST", `api/items/${item.id}/complete`, undefined, `Completed ${item.title}`) }, "Complete")
        : el("button", { type: "button", onclick: () => act("POST", `api/items/${item.id}/reopen`, undefined, "Restored") }, "Restore"),
      open && !timing ? el("button", { type: "button", onclick: () => startTimer("pomodoro", item.id) }, "Pomodoro") : null,
      open && !timing ? el("button", { type: "button", onclick: () => startTimer("timer", item.id) }, "Timer") : null,
      timing ? el("button", { type: "button", onclick: () => act("POST", "api/timer/stop", undefined, "Timer stopped") }, "Stop timer") : null,
      el("span", { class: "spacer" }),
      item.link ? el("a", { href: item.link, target: "_blank", rel: "noopener", class: "icon-btn", title: "Open link" }, icon("link")) : null,
      iconButton("close", "Close (Esc)", closePanel, "close-x ghost")),
    markers);

  const form = el("form", {
    onsubmit: (e) => { e.preventDefault(); savePanel(item); },
    onkeydown: (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); savePanel(item); } },
  });
  const title = el("input", { class: "title-input", value: val(item, "title"), "aria-label": "Title", maxlength: "300",
    oninput: (e) => setDraft(item, "title", e.target.value) });
  form.append(title);
  form.append(el("label", { class: "field" }, el("span", {}, "Notes"),
    el("textarea", { rows: "4", oninput: (e) => setDraft(item, "description", e.target.value) }, val(item, "description") || "")));

  // streams: toggle any number; the starred one sets the colour
  const chosen = val(item, "streams");
  const primary = val(item, "primary_stream_id");
  const pick = el("div", { class: "pick-streams" });
  for (const ctx of ["home", "work"]) {
    const chips = el("div", { class: "chips" });
    for (const s of S.streams.filter((x) => x.context === ctx && !x.archived)) {
      const on = chosen.includes(s.id);
      chips.append(el("button", {
        type: "button", "aria-pressed": String(on), title: on && primary !== s.id ? "Click again to make it the main stream" : "",
        onclick: () => {
          let next = [...val(item, "streams")];
          let prim = val(item, "primary_stream_id");
          if (!on) { next.push(s.id); if (!next.includes(prim)) prim = s.id; }
          else if (prim !== s.id) { prim = s.id; }
          else if (next.length > 1) { next = next.filter((x) => x !== s.id); prim = next[0]; }
          setDraft(item, "streams", next);
          setDraft(item, "primary_stream_id", prim);
          renderPanelForce();
        },
      }, el("i", { style: { background: s.color } }), s.name, on && primary === s.id && chosen.length > 1 ? el("span", { class: "star", title: "Main stream" }, "★") : null));
    }
    pick.append(el("div", { class: "ctx" }, label(ctx)), chips);
  }
  form.append(el("div", { class: "field" }, el("span", {}, "Streams"), pick));

  const imp = el("div", { class: "seg", role: "group", "aria-label": "Importance" }, IMPORTANCE.map(([v, t]) => el("button", {
    type: "button", "aria-pressed": String(val(item, "importance") === v),
    onclick: () => { setDraft(item, "importance", v); renderPanelForce(); },
  }, t)));
  form.append(el("div", { class: "field" }, el("span", {}, "Importance"), imp));

  const planned = val(item, "planned_day") || "";
  const dayInput = el("input", { type: "date", value: planned, onchange: (e) => setDraft(item, "planned_day", e.target.value || null) });
  const quickDay = (text, iso) => el("button", { type: "button", onclick: () => { setDraft(item, "planned_day", iso); renderPanelForce(); } }, text);
  form.append(el("div", { class: "field" }, el("span", {}, "Planned for"),
    el("div", { class: "inline" }, dayInput, quickDay("Today", todayIso()), quickDay("Tomorrow", addDays(todayIso(), 1)),
      planned ? quickDay("Clear", null) : null)));

  const remind = val(item, "remind_at");
  form.append(el("label", { class: "field" }, el("span", {}, "Remind me on my phone at"),
    el("input", { type: "datetime-local", value: remind ? remind.slice(0, 16) : "",
      onchange: (e) => setDraft(item, "remind_at", e.target.value || null) })));
  form.append(el("label", { class: "field" }, el("span", {}, "Link"),
    el("input", { type: "url", value: val(item, "link") || "", placeholder: "https://",
      oninput: (e) => setDraft(item, "link", e.target.value || null) })));

  form.append(el("div", { class: "save-line" },
    el("button", { type: "submit", class: "primary", id: "save", disabled: !dirty(item.id) }, "Save"),
    el("small", {}, "Ctrl+Enter saves")));

  const facts = el("div", { class: "facts" });
  if (duration(item.seconds)) facts.append(el("div", {}, `Time logged: ${duration(item.seconds)}${item.seconds_today ? `, ${duration(item.seconds_today)} today` : ""}`));
  if (item.source === "ha_todo") facts.append(el("div", {}, `On the Home Assistant list ${item.todo_entity}${item.syncing ? ", sending changes" : ""}`));
  facts.append(el("div", {}, `Added ${new Date(item.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}`));
  if (item.completed_at) facts.append(el("div", {}, `Completed ${new Date(item.completed_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}${item.completed_by === "source" ? " in Home Assistant" : ""}`));
  form.append(facts);
  form.append(el("div", { class: "foot" },
    open ? el("button", { type: "button", onclick: () => act("POST", `api/items/${item.id}/archive`, undefined, "Archived. Undo is at the top.") }, "Archive") : el("span"),
    el("button", { type: "button", class: "danger", onclick: () => act("POST", `api/items/${item.id}/delete`, undefined, "Deleted. Undo is at the top.").then(() => { delete ui.drafts[item.id]; ui.openId = null; render(); }) }, "Delete")));

  panel.replaceChildren(actions, form);
}
function renderPanelForce() {
  const a = document.activeElement;
  if (a && a.closest && a.closest("#panel")) a.blur();
  renderPanel();
}

async function savePanel(item) {
  const d = ui.drafts[item.id];
  if (!d || !Object.keys(d).length) return;
  const body = { ...d };
  if ("primary_stream_id" in body) { body.primary_stream = body.primary_stream_id; delete body.primary_stream_id; }
  if (body.remind_at) body.remind_at = `${body.remind_at}:00`;
  body.expected = {};
  for (const f of ["title", "description"]) if (f in d) body.expected[f] = item[f];
  try {
    await act("PATCH", `api/items/${item.id}`, body, "Saved");
    delete ui.drafts[item.id];
    renderPanelForce();
  } catch { /* the toast says why; the draft is kept */ }
}

document.addEventListener("focusout", () => {
  setTimeout(() => {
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
        if (s) bits.push(el("span", { class: "chip" }, el("i", { style: { background: s.color } }), s.name));
      }
      if (p.importance && p.importance !== "normal") bits.push(el("span", { class: "chip" }, p.importance === "critical" ? "Critical" : p.importance === "high" ? "High" : "Low"));
      if (p.planned_day) bits.push(el("span", { class: "chip" }, dayName(p.planned_day)));
      box.replaceChildren(...bits);
    } catch { /* preview is a nicety */ }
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
  } catch { /* toast already shown */ }
}

/* ================= settings ================= */

let haOptions = null;
function settingsBusy() {
  const a = document.activeElement;
  return a && a.closest && a.closest(".settings") && a.matches("input, select, textarea");
}
async function saveSettings(changes, message = "Saved") {
  await act("PATCH", "api/settings", changes, message);
}
function options(list, current, blank) {
  const opts = [blank ? el("option", { value: "" }, blank) : null];
  const seen = new Set();
  for (const o of list) {
    const v = typeof o === "string" ? o : o.entity_id;
    seen.add(v);
    opts.push(el("option", { value: v, selected: v === current }, typeof o === "string" ? o : `${o.name} (${o.entity_id})`));
  }
  if (current && !seen.has(current)) opts.push(el("option", { value: current, selected: true }, current));
  return opts;
}

function renderSettings(view) {
  const st = S.settings;
  const o = haOptions || { todo: [], notify: [], person: [], calendar: [], zones: [] };
  if (!haOptions) api("GET", "api/ha/options").then((x) => { haOptions = x; if (ui.view === "settings") render(); }).catch(() => { haOptions = { todo: [], notify: [], person: [], calendar: [], zones: [] }; });

  const days = el("div", { class: "days" }, DAYS.map((d, i) => el("label", {},
    el("input", { type: "checkbox", checked: st.working_days.includes(i),
      onchange: (e) => {
        const set = new Set(st.working_days);
        if (e.target.checked) set.add(i); else set.delete(i);
        saveSettings({ working_days: [...set] });
      } }), d)));

  const ctx = el("section", {},
    el("h2", {}, "Home and Work"),
    el("p", {}, `Auto shows Work at your work zone, the working-from-home choice when you're home during working hours, and Home the rest of the time. Right now: ${S.context.auto_reason.toLowerCase()}.`),
    el("div", { class: "field" }, el("span", {}, "Working days"), days),
    el("div", { class: "grid2" },
      el("label", { class: "field" }, el("span", {}, "Work starts"),
        el("input", { type: "time", value: st.work_start, onchange: (e) => saveSettings({ work_start: e.target.value }) })),
      el("label", { class: "field" }, el("span", {}, "Work ends"),
        el("input", { type: "time", value: st.work_end, onchange: (e) => saveSettings({ work_end: e.target.value }) })),
      el("label", { class: "field" }, el("span", {}, "Working from home shows"),
        el("select", { onchange: (e) => saveSettings({ wfh_context: e.target.value }) },
          ["both", "work", "home"].map((c) => el("option", { value: c, selected: st.wfh_context === c }, label(c))))),
      el("label", { class: "field" }, el("span", {}, "Where you are comes from"),
        el("select", { onchange: (e) => saveSettings({ presence_entity: e.target.value }) }, options(o.person, st.presence_entity, "Nobody (time only)"))),
      el("label", { class: "field" }, el("span", {}, "Your work zone"),
        el("select", { onchange: (e) => saveSettings({ work_zone_name: e.target.value }) }, options(o.zones, st.work_zone_name))),
      el("label", { class: "field" }, el("span", {}, "Public holidays calendar"),
        el("select", { onchange: (e) => saveSettings({ holiday_calendar: e.target.value }) }, options(o.calendar, st.holiday_calendar, "None")))));

  const p = st.pomodoro;
  const num = (key, text, max) => el("label", { class: "field" }, el("span", {}, text),
    el("input", { type: "number", min: "1", max: String(max), value: p[key],
      onchange: (e) => saveSettings({ pomodoro: { [key]: Number(e.target.value) } }) }));
  const pomo = el("section", {},
    el("h2", {}, "Pomodoro"),
    el("div", { class: "grid2" }, num("focus", "Focus (minutes)", 240), num("short_break", "Short break (minutes)", 240),
      num("long_break", "Long break (minutes)", 240), num("rounds", "Rounds before a long break", 12)),
    el("label", { class: "toggle" }, el("input", { type: "checkbox", checked: p.auto_start_breaks,
      onchange: (e) => saveSettings({ pomodoro: { auto_start_breaks: e.target.checked } }) }), "Start breaks by themselves"),
    el("label", { class: "toggle" }, el("input", { type: "checkbox", checked: p.auto_start_focus,
      onchange: (e) => saveSettings({ pomodoro: { auto_start_focus: e.target.checked } }) }), "Start the next focus round by itself"));

  const targets = el("div", { class: "days" }, o.notify.length ? o.notify.map((n) => el("label", {},
    el("input", { type: "checkbox", checked: st.notify_targets.includes(n),
      onchange: (e) => {
        const set = new Set(st.notify_targets);
        if (e.target.checked) set.add(n); else set.delete(n);
        saveSettings({ notify_targets: [...set] });
      } }), n.replace("notify.mobile_app_", "").replace("notify.", ""))) : el("span", { class: "empty" }, "Looking for your phones…"));
  const notes = el("section", {},
    el("h2", {}, "Phone notifications"),
    el("p", {}, "Sent through the Home Assistant Companion app, with buttons to start the next round, skip, or tick a reminder off."),
    el("div", { class: "field" }, el("span", {}, "Send to"), targets),
    el("label", { class: "toggle" }, el("input", { type: "checkbox", checked: st.notify_pomodoro,
      onchange: (e) => saveSettings({ notify_pomodoro: e.target.checked }) }), "When a focus round or break ends"),
    el("label", { class: "toggle" }, el("input", { type: "checkbox", checked: st.notify_reminders,
      onchange: (e) => saveSettings({ notify_reminders: e.target.checked }) }), "Task reminders"),
    st.notify_targets.length ? el("button", { type: "button", onclick: () => act("POST", "api/notify-test", undefined, "Sent a test notification") }, "Send a test") : null);

  const streams = el("section", {}, el("h2", {}, "Streams"),
    el("p", {}, "Streams group your tasks. Each belongs to Home or Work, and a task can sit in several. Link a stream to a Home Assistant to-do list to keep the two in step."));
  for (const g of ["home", "work"]) {
    streams.append(el("h3", {}, label(g)));
    const mine = S.streams.filter((s) => s.context === g);
    mine.forEach((s, idx) => {
      const live = mine.filter((x) => !x.archived);
      const pos = live.indexOf(s);
      streams.append(el("div", { class: `stream-edit${s.archived ? " archived" : ""}` },
        el("input", { type: "color", value: s.color, "aria-label": `${s.name} colour`, onchange: (e) => act("PATCH", `api/streams/${s.id}`, { color: e.target.value }) }),
        el("input", { value: s.name, "aria-label": "Name", onchange: (e) => act("PATCH", `api/streams/${s.id}`, { name: e.target.value }, "Renamed") }),
        el("select", { "aria-label": "Home or Work", onchange: (e) => act("PATCH", `api/streams/${s.id}`, { context: e.target.value }) },
          ["home", "work"].map((c) => el("option", { value: c, selected: s.context === c }, label(c)))),
        el("select", { "aria-label": "To-do list", onchange: (e) => act("PATCH", `api/streams/${s.id}`, { todo_entity: e.target.value || null }, e.target.value ? "Linked. Syncing now." : "Unlinked") },
          options(o.todo, s.todo_entity, "No to-do list")),
        el("div", { class: "moves" },
          s.archived ? el("button", { type: "button", onclick: () => act("PATCH", `api/streams/${s.id}`, { archived: false }) }, "Restore") : [
            el("button", { type: "button", title: "Move up", "aria-label": `Move ${s.name} up`, disabled: pos <= 0, onclick: () => moveStream(live, pos, -1) }, "↑"),
            el("button", { type: "button", title: "Move down", "aria-label": `Move ${s.name} down`, disabled: pos >= live.length - 1, onclick: () => moveStream(live, pos, 1) }, "↓"),
            el("button", { type: "button", onclick: () => act("PATCH", `api/streams/${s.id}`, { archived: true }, `Archived ${s.name}`) }, "Archive")])));
      void idx;
    });
  }
  const newName = el("input", { placeholder: "New stream name", "aria-label": "New stream name" });
  const newCtx = el("select", { "aria-label": "Home or Work" }, ["home", "work"].map((c) => el("option", { value: c }, label(c))));
  streams.append(el("form", { class: "inline", style: { marginTop: "12px" }, onsubmit: (e) => {
    e.preventDefault();
    act("POST", "api/streams", { name: newName.value, context: newCtx.value }, `Added ${newName.value}`).then(() => { newName.value = ""; });
  } }, newName, newCtx, el("button", { type: "submit" }, "Add stream")));
  streams.append(el("div", { class: "grid2", style: { marginTop: "14px" } },
    ...["home", "work"].map((c) => el("label", { class: "field" }, el("span", {}, `New ${label(c)} tasks go to`),
      el("select", { onchange: (e) => saveSettings({ default_stream: { [c]: e.target.value } }) },
        S.streams.filter((s) => s.context === c && !s.archived).map((s) => el("option", { value: s.key, selected: S.settings.default_stream[c] === s.key }, s.name)))))));

  const more = el("section", {}, el("h2", {}, "More"),
    el("div", { class: "inline" },
      el("a", { href: "#/display" }, "Open the wall view"),
      el("button", { type: "button", onclick: () => act("POST", "api/sync", undefined, "Synced with Home Assistant") }, "Sync to-do lists now"),
      el("button", { type: "button", onclick: showArchive }, "Archived tasks"),
      el("button", { type: "button", onclick: showActivity }, "Recent activity")),
    el("div", { id: "more-list" }),
    el("p", { class: "empty" }, `Stimworld ${S.version}. Keys: 1 Today, 2 Streams, 3 Settings, N add, / search, H W B switch, P pomodoro, Esc close.`));

  view.replaceChildren(el("div", { class: "settings" }, ctx, pomo, notes, streams, more));
}

function moveStream(live, pos, dir) {
  const ids = live.map((s) => s.id);
  [ids[pos], ids[pos + dir]] = [ids[pos + dir], ids[pos]];
  act("POST", "api/streams/order", { ids });
}

async function showArchive() {
  const list = await api("GET", "api/archive");
  const box = $("#more-list");
  box.replaceChildren(el("h3", {}, "Archived tasks"),
    list.length ? el("ul", { class: "list" }, list.map((i) => el("li", { class: "row", "data-rail": "" },
      el("span", { class: "rail" }), el("span"), el("div", { class: "body" }, el("div", { class: "title" }, i.title)),
      el("button", { type: "button", onclick: () => act("POST", `api/items/${i.id}/reopen`, undefined, "Restored").then(showArchive) }, "Restore"))))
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

/* ================= routing, keys, start ================= */

function route() {
  const v = (location.hash.replace(/^#\/?/, "") || "today").split("/")[0];
  ui.view = ["today", "streams", "settings", "display"].includes(v) ? v : "today";
  render();
}

document.addEventListener("keydown", (e) => {
  const typing = e.target.matches && e.target.matches("input, textarea, select");
  if (e.key === "Escape") {
    if (typing) { e.target.blur(); return; }
    if (ui.openId) { closePanel(); return; }
    if (ui.view === "display") location.hash = "#/today";
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key === "z" && !typing && S && S.undo) { e.preventDefault(); act("POST", "api/undo"); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
  const go = { 1: "#/today", 2: "#/streams", 3: "#/settings" }[e.key];
  if (go) { location.hash = go; return; }
  const ctx = { h: "home", w: "work", b: "both", a: "auto" }[e.key.toLowerCase()];
  if (ctx) { act("POST", "api/context", { context: ctx }); return; }
  if (e.key === "n") { e.preventDefault(); $("#quick-input").focus(); return; }
  if (e.key === "/") { e.preventDefault(); $("#search").focus(); return; }
  if (e.key === "p" && S) {
    act("POST", "api/timer/toggle");
  }
});

/* Dark or light: follow Home Assistant's own theme when we're inside it, otherwise the system. */
function applyTheme() {
  let dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  try {
    if (window.parent !== window) {
      const bg = window.parent.getComputedStyle(window.parent.document.documentElement).getPropertyValue("--primary-background-color").trim();
      if (bg) {
        const probe = el("span", { style: { color: bg, display: "none" } });
        document.body.append(probe);
        const [r, g, b] = (getComputedStyle(probe).color.match(/[\d.]+/g) || [255, 255, 255]).map(Number);
        probe.remove();
        dark = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 < 0.45;
      }
    }
  } catch { /* not inside Home Assistant */ }
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

function start() {
  applyTheme();
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) applyTheme(); });
  $("#quick").addEventListener("submit", submitQuick);
  $("#quick-input").addEventListener("input", previewQuick);
  $("#search").addEventListener("input", (e) => { ui.search = e.target.value; render(); });
  $("#filter").addEventListener("change", (e) => { ui.filter = e.target.value; render(); });
  $("#undo").addEventListener("click", () => act("POST", "api/undo"));
  window.addEventListener("hashchange", route);
  window.addEventListener("beforeunload", (e) => { if (ui.openId && dirty(ui.openId)) e.preventDefault(); });
  window.addEventListener("resize", () => S && renderSwitch());
  setInterval(tickClock, 1000);
  setInterval(() => { if (S && S.undo && new Date(S.undo.expires_at) <= now()) { S.undo = null; renderUndo(); } }, 5000);
  refresh().then(route);
  listen();
}

start();
