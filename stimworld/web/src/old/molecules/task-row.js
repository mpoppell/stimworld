import { completeTask as completeItem } from "../../app/state/tasks";
import { thingPath, whereLabel } from "../../app/state/things";
import { startTimer } from "../../app/state/timer";
import { estimateOf, minuteOf as minOf, timeLabel } from "../../app/state/estimates";
import { act } from "../../app/state/api";
import { ago, dayName, dueText, duration, minutes as mins, todayIso, untouched } from "../../app/state/dates";
import { marker as rail, streamById } from "../../app/state/filters";
import { safeHref } from "../../app/state/links";
import { SOURCE_NAMES } from "../../app/state/names";
import { S, ui } from "../../app/state/store";
import { el, icon, iconButton } from "../atoms/dom.js";
import { dragStart, nudge } from "../../app/state/drag";
import { touchRow } from "../../app/state/row-swipe";
import { openTask } from "../../app/state/sheet";
import { eventWhen } from "../../app/state/agenda";


/* ================= list items ================= */

const CONN_VERB = { parent: "Subtask of", leads_to: "Leads to", led_by: "Comes after", blocks: "Needed before", depends_on: "Depended on", linked: "Linked to" };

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


/* The local day something is due: a UTC time (Asana's due_at) can fall on tomorrow here. */
/* "Today 8am" for a due time (a dose from Wellbeing), "Friday" for a due day. */
function itemMeta(item, opts = {}) {
  const bits = [];
  if (item.importance === "critical") bits.push(el("span", { class: "crit" }, "Critical"));
  if (item.importance === "high") bits.push(el("span", { class: "high" }, "High"));
  if (item.carried) bits.push(el("span", { class: "carried" }, `Carried over ×${item.carried}`));
  else if (item.planned_day && item.status === "open" && item.planned_day !== todayIso() && !opts.noDay) bits.push(el("span", {}, `${dayName(item.planned_day)}${item.planned_time ? ` ${timeLabel(minOf(item.planned_time))}` : ""}`));
  if (item.planned_time && item.planned_day === todayIso() && item.status === "open") bits.push(el("span", { class: "at" }, `${timeLabel(minOf(item.planned_time))}, ${mins(estimateOf(item).m)}`));
  if (item.overdue) bits.push(el("span", { class: "overdue" }, `Due ${dueText(item.due)}`));
  else if (item.due && item.status === "open") bits.push(el("span", {}, `Due ${dueText(item.due)}`));
  if (item.waiting && !(item.connections || []).some((c) => c.kind === "depends_on" && c.status === "open")) bits.push(el("span", {}, "Waiting"));
  if (item.ongoing) bits.push(el("span", {}, "Ongoing"));
  if (item.thing_id && ui.view !== "blueprint" && whereLabel(item)) bits.push(el("span", { class: "where", title: thingPath(item.thing_id).join(" › ") }, icon("location_on"), whereLabel(item)));
  if (ui.view !== "streams" || item.streams.length > 1) {
    for (const sid of item.streams) {
      const s = streamById(sid);
      if (s) bits.push(el("span", { class: "strm" }, el("span", { class: "dot", style: { background: s.color } }), s.name));
    }
  }
  if (duration(item.seconds)) bits.push(el("span", { title: "Time logged" }, duration(item.seconds)));
  if (item.source === "ha_todo") bits.push(el("span", { title: item.todo_entity }, item.syncing ? "Sending to list…" : item.link_app ? `From ${item.link_app}` : "On HA list"));
  if (item.source === "asana") {
    if (item.source_score !== null && item.source_score !== undefined) bits.unshift(el("span", { class: "score", title: item.source_score_field || "Score in Asana" }, `${Number(item.source_score).toLocaleString()}`));
    if (item.source_status) bits.push(el("span", { class: "st", title: "Status in Asana" }, item.source_status));
    for (const [name, value] of Object.entries(item.source_fields || {})) bits.push(el("span", { title: name }, `${name} ${value}`));
    const quiet = untouched(item.source_updated_at);  // only worth saying when it's been a while
    if (quiet) bits.push(el("span", { class: "quiet", title: `Last changed in Asana ${ago(item.source_updated_at)}` }, quiet));
  }
  if (item.kind === "email") {
    bits.unshift(el("span", { class: "from", title: item.email_received ? `Received ${new Date(item.email_received).toLocaleString()}` : "" },
      icon(item.source === "gmail" ? "star_fill" : "flag_fill"), item.email_from ? `From ${item.email_from}` : SOURCE_NAMES[item.source]));
    if (item.syncing) bits.push(el("span", {}, `Updating ${SOURCE_NAMES[item.source]}…`));
  }
  const hint = connectionHint(item);
  if (hint) bits.push(hint);
  return bits.length ? el("div", { class: "meta" }, bits) : null;
}

/* Where a task came from, as a link you can open straight from the list. */
const SOURCE_LINK = { asana: "Asana", gmail: "Gmail", outlook: "Outlook", ha_todo: "Home Assistant" };
function originalLink(item) {
  if (item.link && item.link_app && item.link.startsWith("/")) {
    // an app in Home Assistant (Wellbeing, say): open it in the same window, Stimworld runs inside Home Assistant
    return { href: item.link, label: `Open in ${item.link_app}`, icon: "open_in_new", target: "_top" };
  }
  if (item.link && /^https?:\/\//i.test(item.link)) {
    return { href: item.link, label: SOURCE_LINK[item.source] ? `Open in ${SOURCE_LINK[item.source]}` : "Open the link", icon: "open_in_new", target: "_blank" };
  }
  if (item.source === "ha_todo" && item.todo_entity) {
    // Home Assistant's To-do page for the list it's on, in the same window (Stimworld runs inside Home Assistant)
    return { href: `/todo?entity_id=${encodeURIComponent(item.todo_entity)}`, label: "Open the list in Home Assistant", icon: "open_in_new", target: "_top" };
  }
  return null;
}
function originButton(item) {
  const o = originalLink(item);
  if (!o) return null;
  return el("a", { class: "icon-btn state origin", href: o.href, target: o.target, rel: "noopener", title: o.label, "aria-label": `${o.label}: ${item.title}`,
    onclick: (e) => e.stopPropagation() }, icon(o.icon));
}

function row(item, opts = {}) {
  const timing = S.timer.status !== "idle" && S.timer.item_id === item.id;
  const li = el("li", {
    class: `item state${item.status === "done" ? " done" : ""}${ui.openId === item.id ? " selected" : ""}${timing ? " timing" : ""}`,
    "data-id": item.id, "data-done": item.status === "done", "data-rail": rail(item), tabindex: "0",
    onclick: (e) => {
      if (e.target.closest("button, a, [data-handle]") || li.dataset.dragged) return;
      if ((e.ctrlKey || e.metaKey) && safeHref(item.link)) { window.open(safeHref(item.link), "_blank", "noopener"); return; }
      openTask(item.id);
    },
    onkeydown: (e) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === "Enter") openTask(item.id);
      if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) { e.preventDefault(); nudge(item, e.key === "ArrowUp" ? -1 : 1, e.currentTarget); }
    },
  },
  el("span", { class: "rail-bar" }),
  el("button", {
    type: "button", class: "check state", "aria-label": item.status === "done" ? `Restore ${item.title}` : `Complete ${item.title}`,
    onclick: () => item.status === "done"
      ? act("POST", `api/items/${item.id}/reopen`, undefined, `Restored ${item.title}`)
      : completeItem(item),
  }, icon("radio_button_unchecked", "off"), icon("check_circle_fill", "on")),
  el("div", { class: "body" }, el("div", { class: "headline" }, item.title), itemMeta(item, opts)),
  el("span", { class: "acts" },
    opts.addToday
      ? iconButton("playlist_add", `Add ${item.title} to today`,
        () => act("PATCH", `api/items/${item.id}`, { planned_day: todayIso() }, `Added ${item.title} to today`), "add-today")
      : null,
    originButton(item),
    item.link_app && item.status === "open"
      ? iconButton("close", `Close ${item.title}${item.link_app === "Wellbeing" ? " (Wellbeing counts a dose as skipped)" : ""}`,
        () => act("POST", `api/items/${item.id}/delete`, undefined, `Closed ${item.title}`), "close-app")
      : null,
    item.status === "open" && !opts.noTimer
      ? iconButton(timing ? "pause" : "play_arrow", timing ? "Pause the timer" : "Start a pomodoro on this",
        () => timing ? act("POST", "api/timer/pause") : startTimer("pomodoro", item.id), "go")
      : null),
  item.status === "open"
    ? el("span", { class: "handle", "data-handle": true, title: "Drag to reorder (or Alt + ↑ ↓)", "aria-hidden": "true" }, icon("drag_indicator"))
    : el("span"));
  li.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" && !e.target.closest("[data-handle]")) touchRow(e, li, item);
    else if (item.status === "open") dragStart(e, li, item);
  });
  return li;
}

export { row };
