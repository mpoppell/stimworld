import { S, ui } from "../state/store.js";
import { SOURCE_NAMES } from "../state/names.js";
import { el, icon, iconButton, safeHref } from "../atoms/dom.js";
import { act } from "../state/api.js";
import { dayName, duration, todayIso } from "../state/dates.js";
import { streamById } from "../state/lookup.js";
import { ago, untouched } from "../state/filters.js";
import { rail } from "../atoms/rail.js";
import { startTimer } from "../organisms/app-bar.js";
import { dragStart, nudge, touchRow } from "../state/drag.js";
import { mins } from "../organisms/schedule.js";
import { openPanel } from "../organisms/task-sheet.js";
import { completeItem, connectionHint } from "../organisms/connections.js";
import { estimateOf, minOf, timeLabel } from "../organisms/planner.js";
import { thingPath, whereLabel } from "../state/things.js";


/* ================= list items ================= */

/* The local day something is due: a UTC time (Asana's due_at) can fall on tomorrow here. */
function dueDay(due) {
  if (!due) return null;
  if (due.length <= 10) return due;
  const t = new Date(due);
  return Number.isNaN(t.getTime()) ? due.slice(0, 10) : t.toLocaleDateString("en-CA");
}
/* "Today 8am" for a due time (a dose from Wellbeing), "Friday" for a due day. */
function dueText(due) {
  const day = dayName(dueDay(due));
  if (due.length <= 10 || /T00:00(:00)?/.test(due)) return day;
  const t = new Date(due);
  if (Number.isNaN(t.getTime())) return day;
  return `${day} ${t.toLocaleTimeString([], { hour: "numeric", minute: t.getMinutes() ? "2-digit" : undefined }).replace(/\s/g, "").toLowerCase()}`;
}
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
    "data-id": item.id, "data-rail": rail(item), tabindex: "0",
    onclick: (e) => {
      if (e.target.closest("button, a, .handle") || li.dataset.dragged) return;
      if ((e.ctrlKey || e.metaKey) && safeHref(item.link)) { window.open(safeHref(item.link), "_blank", "noopener"); return; }
      openPanel(item.id);
    },
    onkeydown: (e) => {
      if (e.target !== e.currentTarget) return;
      if (e.key === "Enter") openPanel(item.id);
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
    ? el("span", { class: "handle", title: "Drag to reorder (or Alt + ↑ ↓)", "aria-hidden": "true" }, icon("drag_indicator"))
    : el("span"));
  li.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" && !e.target.closest(".handle")) touchRow(e, li, item);
    else if (item.status === "open") dragStart(e, li, item);
  });
  return li;
}

export { dueDay, dueText, row };
