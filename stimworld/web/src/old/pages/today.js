import { nextUp } from "../../app/state/agenda";
import { addDays, dueDay, todayIso } from "../../app/state/dates";
import { visibleItems } from "../../app/state/filters";
import { label } from "../../app/state/names";
import { S, changed as render, ui } from "../../app/state/store";
import { button, el } from "../atoms/dom.js";
import { row } from "../molecules/task-row.js";
import { waterMeter } from "../molecules/water.js";
import { scheduleSection } from "../organisms/schedule.js";
import { section } from "../molecules/section.js";
import { setupCard } from "../organisms/connections-card.js";


function viewToday() {
  const items = visibleItems();
  const open = items.filter((i) => i.status === "open");
  const today = open.filter((i) => i.today);
  const carried = today.filter((i) => i.carried);
  const planned = today.filter((i) => !i.carried);
  const focus = planned.filter((i) => i.focus);
  const rest = planned.filter((i) => !i.focus);
  const done = items.filter((i) => i.status === "done");
  const weekEnd = addDays(todayIso(), 6);
  const upcoming = open.filter((i) => !i.today && ((i.planned_day && i.planned_day <= weekEnd) || (!i.planned_day && i.due && dueDay(i.due) <= weekEnd)));
  const d = new Date(`${todayIso()}T12:00:00`);
  const counts = [`${today.length} to do`];
  const crit = today.filter((i) => i.importance === "critical").length;
  const high = today.filter((i) => i.importance === "high").length;
  if (crit) counts.push(`${crit} critical`);
  if (high) counts.push(`${high} high`);
  if (done.length) counts.push(`${done.length} done`);
  const frag = el("div", {},
    el("div", { class: "day-head" },
      el("h2", {}, d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })),
      el("span", { class: "sub" }, `${label(S.context.context)}: ${counts.join(", ")}`),
      el("span", { class: "sub next-up", id: "next-up" }, nextUp())),
    waterMeter());
  const setup = ui.filter === "all" && !ui.search ? setupCard() : null;
  if (setup) frag.append(setup);
  if (ui.filter === "done") {
    frag.append(section("Completed in the last week", done, "Nothing completed in the last week yet."));
    return frag;
  }
  // Every section is a drop zone: drag a task between them to focus it, plan it or complete it.
  // Focus comes first, above the calendar: it's what the day is for.
  frag.append(section("Focus", focus, "Drag a task here to make it one of today's focus tasks.", "focus"));
  if ((ui.filter === "all" || ui.filter === "today") && !ui.search) {
    const schedule = scheduleSection();
    if (schedule) frag.append(schedule);
  }
  if (carried.length) frag.append(section("Carried over", carried, "", "carried"));
  const todayBox = section(focus.length ? "Also today" : "Today", rest,
    today.length ? "Drag a task here to plan it for today." : "Nothing else planned for today. Add a task above, or pick one below.", "today");
  const unplanned = open.filter((i) => !i.today && !i.planned_day && !i.planned_week && !upcoming.includes(i));
  if (unplanned.length && !ui.search) todayBox.append(unplannedPicker(unplanned));
  frag.append(todayBox);
  frag.append(section("Done today", done, "Drag a task here to complete it.", "done", 3));
  frag.append(section("Coming up this week", upcoming, "Drag a task here to plan it for tomorrow.", "upcoming"));
  return frag;
}

/* Tasks with no day or week yet, folded under Today: open it, then add one with a tap. */
function unplannedPicker(items) {
  const open = !!ui.showAll.unplanned;
  const box = el("div", { class: "unplanned" },
    button("text", open ? "Hide unplanned" : `Add from unplanned (${items.length})`,
      () => { ui.showAll.unplanned = !open; render(); },
      { icon: open ? "expand_less" : "playlist_add" }));
  if (!open) return box;
  const limit = 8;
  const all = ui.showAll["section:unplanned"] || items.length <= limit;
  box.append(el("ul", { class: "list" }, (all ? items : items.slice(0, limit)).map((i) => row(i, { addToday: true, noTimer: true }))));
  if (!all) box.append(button("text", `Show ${items.length - limit} more`, () => { ui.showAll["section:unplanned"] = true; render(); }));
  return box;
}

export { viewToday };
