import { register as reg, thingById } from "../../app/state/things";
import { act } from "../../app/state/api";
import { S, changed as render, ui } from "../../app/state/store";
import { toast } from "../../app/state/toast";
import { $, button, chip, el, icon, iconButton, outlined, select, switchRow } from "../atoms/dom.js";
import { renderPanelForce } from "./task-sheet.js";
import { THING_STATUS, thingOptions } from "../state/things.js";
import { bpPrefs, bpSave } from "../pages/blueprint-table.js";
import { closeColumnMenu, columnMenuAway } from "./column-menu.js";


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

export { fieldPrefs, hideField, moveField, openRulesDialog, pinField, viewsButton };
