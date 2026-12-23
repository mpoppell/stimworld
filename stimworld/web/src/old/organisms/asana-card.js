import { S, ui } from "../state/store.js";
import { button, chip, el, icon, iconButton, outlined, seg, select, switchRow } from "../atoms/dom.js";
import { act, api } from "../state/api.js";
import { toast } from "../atoms/toast.js";
import { label } from "../state/lookup.js";
import { ago } from "../state/filters.js";
import { render } from "../pages/render.js";
import { settingsBusy } from "../pages/settings.js";
import { asanaWizard } from "./asana-setup.js";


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

export { MARKER_NAMES, asanaCard, previewBlock, rulesEditor };
