import { act } from "../../app/state/api";
import { addDays, todayIso } from "../../app/state/dates";
import { changed as render } from "../../app/state/store";
import { $, button, el, outlined, select } from "../atoms/dom.js";
import { shortDate } from "./schedule.js";
import { bpPrefs, bpSave, bpValue } from "../pages/blueprint-table.js";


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

export { bpMatch, closeColumnMenu, columnMenuAway, filterText, openColumnMenu };
