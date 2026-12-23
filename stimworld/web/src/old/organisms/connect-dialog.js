import { act, api } from "../../app/state/api";
import { $, chip, el, icon, iconButton, outlined } from "../atoms/dom.js";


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

export { END_ICON, closeConnect, connectDialog, openConnect, openConnectChoice, openConnectEnd };
