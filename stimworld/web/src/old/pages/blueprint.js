import { register as reg, thingById } from "../../app/state/things";
import { act } from "../../app/state/api";
import { shortDate, todayIso } from "../../app/state/dates";
import { safeHref } from "../../app/state/links";
import { changed as render, ui } from "../../app/state/store";
import { $, button, chip, el, icon, iconButton, outlined, seg, smallChip } from "../atoms/dom.js";
import { row } from "../molecules/task-row.js";
import { openThingPanel } from "../organisms/task-sheet.js";
import { openConnectEnd } from "../organisms/connect-dialog.js";
import { openOutline } from "../organisms/outline.js";
import { DETAIL_LABELS, THING_KINDS, THING_STATUS, TIE_KINDS, tasksAt, thingKids } from "../state/things.js";
import { openThing } from "../organisms/thing-editor.js";
import { filesStrip } from "../molecules/files.js";
import { viewBlueprintTable } from "./blueprint-table.js";
import { openThingConnect } from "../organisms/thing-sheet.js";
import { openRulesDialog, viewsButton } from "../organisms/saved-views.js";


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
    mine.length || done.length ? el("ul", { class: "list", "data-tasks": true }, mine.map((i) => row(i)), done.map((i) => row(i))) : null,
    add, filesStrip(`thing:${t.id}`, t.name));
}

function revealThing(id) {
  ui.bpFilter = "";
  for (let p = thingById(id), n = 0; p && n < 20; p = thingById(p.parent_id), n++) ui.bpOpen[p.id] = true;
  ui.bpOpen[id] = true;
  if (ui.view !== "blueprint") location.hash = "#/blueprint"; else render();
}

export { revealThing, viewBlueprint };
