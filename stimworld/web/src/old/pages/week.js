import { act } from "../../app/state/api";
import { addDays, dayName, now, todayIso } from "../../app/state/dates";
import { visibleItems } from "../../app/state/filters";
import { label } from "../../app/state/names";
import { S, changed as render, ui } from "../../app/state/store";
import { toast } from "../../app/state/toast";
import { $, button, el, icon, iconButton, isPhone, seg } from "../atoms/dom.js";
import { dueDay, row } from "../molecules/task-row.js";
import { calendarCovers, eventHref, eventsOn, hm, mins, scheduleSection, shortDate } from "../organisms/schedule.js";
import { quickContext } from "../organisms/quick-add.js";
import { daySwipe } from "../state/drag.js";


/* ----- Week: plan the week by dragging tasks onto days, with each day's calendar beside them ----- */

const UNPLANNED_LIMIT = 15;
function mondayOf(iso) {
  const d = new Date(`${iso}T12:00:00`);
  return addDays(iso, -((d.getDay() + 6) % 7));
}
function weekLabel(monday) {
  const sun = addDays(monday, 6);
  const f = (iso, opts) => new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, opts);
  const thisWeek = mondayOf(todayIso());
  const name = monday === thisWeek ? "This week" : monday === addDays(thisWeek, 7) ? "Next week" : monday === addDays(thisWeek, -7) ? "Last week" : "";
  return [name, `${f(monday, { day: "numeric", month: "short" })} to ${f(sun, { day: "numeric", month: "short" })}`];
}
/* Which day a task sits on in the week: the day it's planned for, or (not planned) the day it's due. */
function weekDayOf(item) {
  if (item.planned_day && item.planned_day < todayIso()) return todayIso();  // planned earlier, still open: it's today's now
  if (item.planned_day) return item.planned_day;
  if (!item.planned_week && item.due) return dueDay(item.due);
  return null;
}

/* Work days only, or the whole week: remembered for each of Home, Work and Both. Work starts on work days. */
function weekShowsWorkDays() {
  const ctx = S.context.context;
  let v = null;
  try { v = localStorage.getItem(`sw.weekdays.${ctx}`); } catch { /* no storage */ }
  return v ? v === "work" : ctx === "work";
}
function setWeekShows(v) {
  try { localStorage.setItem(`sw.weekdays.${S.context.context}`, v); } catch { /* no storage */ }
  render();
}
function isWorkDay(day) {
  const wd = (new Date(`${day}T12:00:00`).getDay() + 6) % 7;  // Monday 0, like Home Assistant's settings
  return (S.settings.working_days || [0, 1, 2, 3, 4]).includes(wd);
}
function openDay(day) { location.hash = `#/week/${day}`; }

const EVENTS_SHOWN = 3;  // per day on the board; the rest are a click away

function weekData(monday) {
  const days = [...Array(7)].map((_, n) => addDays(monday, n));
  const sunday = days[6];
  const items = visibleItems().filter((i) => i.status === "open");
  return {
    days, sunday,
    onDay: (day) => items.filter((i) => weekDayOf(i) === day),
    anyDay: items.filter((i) => !i.planned_day && i.planned_week === monday),
    // not planned: no day, no week, and not due this week (those sit on their due day)
    notPlanned: items.filter((i) => !i.planned_day && !i.planned_week && !(weekDayOf(i) >= monday && weekDayOf(i) <= sunday)),
  };
}

function laneAnyDay(monday, tasks, opts = {}) {
  return el("section", { class: `wk-day anyday${opts.wide ? " wide" : ""}`, "data-zone": `week:${monday}`, "aria-label": "Any day this week" },
    el("header", {}, el("span", { class: "dow" }, "Any day this week"), el("span", { class: "count" }, tasks.length ? `${tasks.length}` : "")),
    el("ul", { class: "list" }, tasks.map((i) => row(i, { noTimer: !opts.wide }))),
    tasks.length ? null : el("p", { class: "empty drop-hint" }, "For this week, not a set day"));
}

function laneNotPlanned(tasks) {
  const all = ui.showAll.unplanned;
  const shown = all ? tasks : tasks.slice(0, UNPLANNED_LIMIT);
  return el("section", { class: "unplanned", "data-zone": "unplanned" },
    el("h3", { class: "section-title" }, `Not planned yet${tasks.length ? ` (${tasks.length})` : ""}`),
    el("ul", { class: "list" }, shown.map((i) => row(i))),
    tasks.length ? null : el("p", { class: "empty drop-hint" }, "Everything open is planned. Drag a task here to unplan it."),
    tasks.length > UNPLANNED_LIMIT ? button("text", all ? "Show fewer" : `Show ${tasks.length - UNPLANNED_LIMIT} more`, () => { ui.showAll.unplanned = !all; render(); }) : null);
}

function addOnDay(day) {
  if (ui.addingDay !== day) return button("text", "Add", () => { ui.addingDay = day; render(); }, { icon: "add", cls: "wk-add" });
  const input = el("input", { class: "wk-add-input", placeholder: "Task, then Enter", "aria-label": `Add a task on ${dayName(day)}`,
    onkeydown: async (e) => {
      if (e.key === "Escape") { e.stopPropagation(); ui.addingDay = null; render(); }
      if (e.key !== "Enter" || !input.value.trim()) return;
      const text = input.value.trim();
      input.disabled = true;
      try { const data = await act("POST", "api/quick-add", { text, context: quickContext(), planned_day: day }); toast(`Added ${data.item.title} on ${dayName(day)}`); }
      finally { ui.addingDay = day; render(); setTimeout(() => { const again = $(".wk-add-input"); if (again) again.focus(); }, 0); }
    }, onblur: () => { setTimeout(() => { if (ui.addingDay === day && !(document.activeElement || {}).classList?.contains("wk-add-input")) { ui.addingDay = null; render(); } }, 150); } });
  setTimeout(() => input.focus(), 0);
  return input;
}

function viewWeek() {
  if (ui.weekDay) return viewDay(ui.weekDay);
  const monday = ui.weekStart || mondayOf(todayIso());
  const { days, sunday, onDay, anyDay, notPlanned } = weekData(monday);
  const workOnly = weekShowsWorkDays();
  const shownDays = workOnly ? days.filter(isWorkDay) : days;
  const hidden = days.filter((d) => !shownDays.includes(d));
  const hiddenTasks = hidden.reduce((n, d) => n + onDay(d).length, 0);
  const [name, range] = weekLabel(monday);
  const ctx = S.context.context;
  const st = S.settings;
  const workMins = (() => { const [a, b] = [st.work_start, st.work_end].map((t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; }); return Math.max(b - a, 60); })();

  const head = el("div", { class: "week-head" },
    el("div", { class: "week-title" }, el("h2", {}, name || range), name ? el("span", { class: "sub" }, range) : null),
    el("div", { class: "week-nav" },
      seg([["work", "Work days"], ["all", "All week"]], workOnly ? "work" : "all", setWeekShows, "seg-sm"),
      iconButton("chevron_right", "Previous week", () => { ui.weekStart = addDays(monday, -7); render(); }, "flip"),
      monday !== mondayOf(todayIso()) ? button("text", "This week", () => { ui.weekStart = null; render(); }) : null,
      iconButton("chevron_right", "Next week", () => { ui.weekStart = addDays(monday, 7); render(); })));

  // events lasting days (Comms blackout, leave) show once for the week, not in every column
  const covered = days.some(calendarCovers);
  const seen = new Set();
  const longOnes = [];
  for (const day of shownDays) for (const e of eventsOn(day)) if (e.all_day && e.days > 1 && !seen.has(e.id)) { seen.add(e.id); longOnes.push(e); }
  const strip = longOnes.length ? el("div", { class: "allday week-strip" }, el("span", { class: "muted" }, "This week"),
    longOnes.map((e) => el("span", { class: `chip sm ev-${e.context}`, title: `${label(e.context)}: ${shortDate(e.start)} to ${shortDate(e.end)}` },
      el("span", { class: "dot" }), e.title, el("small", {}, ` ${e.start < monday ? "until" : `${shortDate(e.start)} to`} ${shortDate(e.end)}`)))) : null;

  // on a phone: one day at a time, chosen from a strip of days (each one a place to drop a task too)
  const phone = isPhone();
  let pills = null;
  let sel = null;
  if (phone) {
    sel = shownDays.includes(ui.phoneDay) ? ui.phoneDay : shownDays.includes(todayIso()) ? todayIso() : shownDays[0];
    ui.phoneDay = sel;
    pills = el("div", { class: "day-pills", role: "tablist", "aria-label": "Days" }, shownDays.map((day) => {
      const d = new Date(`${day}T12:00:00`);
      const n = onDay(day).length;
      return el("section", { class: `day-pill${day === sel ? " on" : ""}${day === todayIso() ? " today" : ""}${day < todayIso() ? " past" : ""}`,
        "data-zone": `day:${day}`, role: "tab", "aria-selected": String(day === sel), tabindex: "0",
        "aria-label": `${d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}, ${n} ${n === 1 ? "task" : "tasks"}`,
        onclick: () => { ui.phoneDay = day; render(); },
        onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ui.phoneDay = day; render(); } } },
      el("span", { class: "dow" }, d.toLocaleDateString(undefined, { weekday: "narrow" })),
      el("span", { class: "dom" }, String(d.getDate())),
      el("span", { class: "n" }, n ? String(n) : ""),
      el("ul", { class: "list" }));
    }));
  }
  const board = el("div", { class: `week-board${phone ? " one-day" : ""}`, style: { "--cols": String(shownDays.length + 1) } });
  for (const day of shownDays) {
    if (phone && day !== sel) continue;
    const d = new Date(`${day}T12:00:00`);
    const isToday = day === todayIso();
    const past = day < todayIso();
    const weekend = !isWorkDay(day);
    const evs = calendarCovers(day) ? eventsOn(day) : [];
    const oneDay = evs.filter((e) => e.all_day && e.days <= 1);
    const timed = evs.filter((e) => !e.all_day && (ctx === "both" || e.context === ctx));
    const meetingMins = timed.reduce((n, e) => n + Math.round((new Date(e.end) - new Date(e.start)) / 60000), 0);
    const tasks = onDay(day);
    const more = timed.length - EVENTS_SHOWN;
    const longDay = d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
    const col = el("section", { class: `wk-day${isToday ? " today" : ""}${past ? " past" : ""}${weekend ? " weekend" : ""}${tasks.length ? "" : " no-tasks"}`, "data-zone": `day:${day}`, "aria-label": longDay },
      el("button", { class: "wk-day-head", type: "button", title: `Open ${longDay}`, onclick: () => openDay(day) },
        el("span", { class: "dow" }, d.toLocaleDateString(undefined, { weekday: "short" })),
        el("span", { class: "dom" }, String(d.getDate())),
        isToday ? el("span", { class: "chip sm today-chip" }, "Today") : null,
        el("span", { class: "count" }, tasks.length ? `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}` : ""),
        icon("chevron_right")),
      meetingMins ? el("div", { class: "load", title: `${mins(meetingMins)} of meetings` },
        el("span", { class: "bar", style: { width: `${Math.min(100, Math.round(meetingMins / workMins * 100))}%` } }),
        el("small", {}, `${timed.length} ${timed.length === 1 ? "meeting" : "meetings"}, ${mins(meetingMins)}`)) : null);
    if (oneDay.length || timed.length) {
      col.append(el("ul", { class: "wk-events" },
        oneDay.map((e) => el("li", { class: `allday-ev ev-${e.context}`, title: label(e.context) }, el("span", { class: "dot" }), e.title)),
        timed.slice(0, EVENTS_SHOWN).map((e) => {
          const ended = new Date(e.end) <= now();
          return el("li", { class: `ev-${e.context}${ended ? " ended" : ""}`, title: [e.title, e.location, e.link ? `Open in ${e.link_app}` : ""].filter(Boolean).join(", ") },
            el(e.link ? "a" : "span", { class: "ev-line", ...eventHref(e) }, el("span", { class: "dot" }), el("b", {}, e.began ? "…" : hm(new Date(e.start))), " ", e.title));
        }),
        more > 0 ? el("li", { class: "more" }, el("button", { type: "button", onclick: () => openDay(day) }, `${more} more`)) : null));
    }
    col.append(el("ul", { class: "list" }, tasks.map((i) => row(i, { noTimer: true, noDay: true }))));
    if (!past) col.append(addOnDay(day));
    if (phone) daySwipe(col, shownDays, day);
    board.append(col);
  }
  board.append(laneAnyDay(monday, anyDay));

  return el("div", { class: "week" }, head,
    el("p", { class: "muted week-help" }, phone ? "Tap a day, or swipe across it for the next. Hold a task to drag it onto another day."
      : "Drag tasks onto a day to plan them, or back down to unplan them. Open a day for its full schedule."),
    strip, pills,
    !covered && Object.values(st.calendars || {}).some((v) => v !== "off") ? el("p", { class: "wk-note" }, "Calendars are read for this week and next only.") : null,
    hiddenTasks ? el("p", { class: "wk-note" }, `${hiddenTasks} ${hiddenTasks === 1 ? "task" : "tasks"} on ${hidden.filter((d) => onDay(d).length).map((d) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" })).join(" and ")}. `,
      el("button", { type: "button", class: "link-btn", onclick: () => setWeekShows("all") }, "Show all week")) : null,
    board, laneNotPlanned(notPlanned));
}

/* One day: its whole schedule beside the tasks planned for it, with this week's other tasks to drag in. */
function viewDay(day) {
  const monday = mondayOf(day);
  const { onDay, anyDay, notPlanned } = weekData(monday);
  const d = new Date(`${day}T12:00:00`);
  const tasks = onDay(day);
  const step = (n) => { let next = addDays(day, n); if (weekShowsWorkDays()) for (let k = 0; k < 7 && !isWorkDay(next); k++) next = addDays(next, n); return next; };
  const head = el("div", { class: "week-head" },
    el("div", { class: "week-title" },
      button("text", "Week", () => { location.hash = "#/week"; }, { icon: "arrow_back" }),
      el("h2", {}, d.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })),
      day === todayIso() ? el("span", { class: "chip sm today-chip" }, "Today")
        : ["Tomorrow", "Yesterday"].includes(dayName(day)) ? el("span", { class: "sub" }, dayName(day)) : null),
    el("div", { class: "week-nav" },
      iconButton("chevron_right", "Previous day", () => openDay(step(-1)), "flip"),
      day !== todayIso() ? button("text", "Today", () => openDay(todayIso())) : null,
      iconButton("chevron_right", "Next day", () => openDay(step(1)))));
  const planned = el("section", { class: "day-tasks", "data-zone": `day:${day}`, "aria-label": `Tasks on ${dayName(day)}` },
    el("h3", { class: "section-title" }, `Planned${tasks.length ? ` (${tasks.length})` : ""}`),
    el("ul", { class: "list" }, tasks.map((i) => row(i, { noDay: true }))),
    tasks.length ? null : el("p", { class: "empty drop-hint" }, "Nothing planned. Drag a task here, or add one."),
    day >= todayIso() ? addOnDay(day) : null);
  const schedule = scheduleSection(day) || el("section", { class: "schedule" }, el("h3", { class: "section-title" }, "Schedule"),
    el("p", { class: "empty" }, "Choose calendars in Settings → Calendars to see your events here."));
  return el("div", { class: "week day-view" }, head,
    el("div", { class: "day-grid" }, schedule, el("div", { class: "day-side" }, planned, laneAnyDay(monday, anyDay, { wide: true }), laneNotPlanned(notPlanned))));
}

export { isWorkDay, mondayOf, viewWeek };
