import { register as reg, thingById, thingPath } from "../../app/state/things";
import { act, api } from "../../app/state/api";
import { S, changed as render, ui } from "../../app/state/store";
import { toast } from "../../app/state/toast";
import { button, chip, el, icon, iconButton, isPhone, outlined, select } from "../atoms/dom.js";
import { row } from "../molecules/task-row.js";
import { closePanel, openThingPanel, panelEditing } from "./task-sheet.js";
import { closeConnect, connectDialog } from "./connect-dialog.js";
import { DETAIL_LABELS, PLANT_KEYS, THING_KINDS, THING_STATUS, TIE_KINDS, tasksAt, thingBelow, thingKids, thingOptions } from "../state/things.js";
import { revealThing } from "../pages/blueprint.js";
import { openThing } from "./thing-editor.js";
import { filesStrip } from "../molecules/files.js";
import { MAP_ROOMS } from "./floor-map.js";
import { fieldPrefs, hideField, moveField, pinField } from "./saved-views.js";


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
    mine.length ? el("ul", { class: "list", "data-tasks": true }, open.map((i) => row(i)), mine.filter((i) => i.status !== "open").map((i) => row(i))) : null,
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

export { openThingConnect, renderThingPanel, thingConnRow };
