import { register as reg, thingById, thingPath } from "../../app/state/things";
import { shortDate } from "../../app/state/dates";
import { act } from "../../app/state/api";
import { changed as render, ui } from "../../app/state/store";
import { toast } from "../../app/state/toast";
import { $, button, chip, el, icon, iconButton, outlined, select } from "../atoms/dom.js";
import { THING_KINDS, THING_STATUS, tasksAt, thingOptions } from "../state/things.js";
import { revealThing } from "./blueprint.js";
import { openThing } from "../organisms/thing-editor.js";
import { filesFor } from "../molecules/files.js";
import { bpMatch, filterText, openColumnMenu } from "../organisms/column-menu.js";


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

export { bpPrefs, bpSave, bpValue, viewBlueprintTable };
