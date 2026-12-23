import { S, ui } from "../state/store.js";
import { button, el, icon, iconButton, outlined } from "../atoms/dom.js";
import { act, api } from "../state/api.js";
import { toast } from "../atoms/toast.js";
import { dayName, todayIso } from "../state/dates.js";
import { ago } from "../state/filters.js";
import { dueText } from "../molecules/task-row.js";
import { openPanel, renderPanelForce, setSyncDraft, syncDrafts } from "./task-sheet.js";
import { END_ICON, openConnect } from "./connect-dialog.js";
import { openEnd, openOutline } from "./outline.js";
import { thingById, thingPath } from "../state/things.js";
import { thingConnRow } from "./thing-sheet.js";


/* ================= connections ================= */
/* Tasks connect four ways: a subtask of a bigger task, a dependency (it can't start until another is
   done), leads to (a task or a calendar event it builds up to), or linked. A row shows one hint, the
   task sheet lists them all, and the outline (Show all) opens them a level at a time. */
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

export { asanaNote, completeItem, connectionHint, connectionsSection, eventWhen };
