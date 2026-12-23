import { startTimer } from "../../app/state/timer";
import { act } from "../../app/state/api";
import { streamById } from "../../app/state/filters";
import { S, changed as render, ui } from "../../app/state/store";
import { setTheme } from "../../app/state/theme";
import { $, el, icon } from "../atoms/dom.js";
import { openPanel } from "./task-sheet.js";
import { quickContext } from "./quick-add.js";
import { openPlanner } from "./planner.js";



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

export { openPalette };
