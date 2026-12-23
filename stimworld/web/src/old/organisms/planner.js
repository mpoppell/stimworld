import { act } from "../../app/state/api";
import { dayName, now, todayIso } from "../../app/state/dates";
import { inContext } from "../../app/state/filters";
import { S, ui } from "../../app/state/store";
import { button, el, iconButton } from "../atoms/dom.js";
import { dueDay, dueText } from "../molecules/task-row.js";
import { isWorkDay } from "../pages/week.js";
import { hm, mins, todaysAgenda } from "./schedule.js";
import { closeConnect, connectDialog } from "./connect-dialog.js";


/* ================= planning the day =================
   Your day between meetings: the free gaps in your hours (work hours on a work day, 8 am to 9 pm
   otherwise), tasks dragged (or tapped, then tapped onto a time) into them, sized by their estimate.
   Estimates: one set here, else Asana's Estimated time, else its Effort, else a 30-minute guess. */
const PLAN_SNAP = 15;
const PLAN_GUESS = 30;

function minOf(hhmm) { const [h, m] = hhmm.split(":").map(Number); return h * 60 + m; }
function hhmmOf(m) { return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }
function timeLabel(m) { const d = new Date(2000, 0, 1, Math.floor(m / 60), m % 60); return hm(d); }

function estimateOf(item) {
  if (item.estimate) return { m: item.estimate, from: "set here" };
  if (item.source_estimate) return { m: item.source_estimate, from: `from ${item.source_estimate_from || "Asana"}` };
  return { m: PLAN_GUESS, from: "a guess", guess: true };
}

/* The day as minutes: its hours, its meetings, the tasks with a time, and what's free. */
function dayPlan(day = todayIso()) {
  const st = S.settings;
  const ctx = S.context.context;
  const workish = ctx !== "home" && isWorkDay(day);
  let from = workish ? minOf(st.work_start || "09:00") : 8 * 60;
  let to = workish ? minOf(st.work_end || "17:00") : 21 * 60;
  const startOfDay = new Date(`${day}T00:00:00`);
  const minute = (d) => Math.round((new Date(d) - startOfDay) / 60000);
  const meetings = todaysAgenda(day).list.filter((e) => !e.task && !e.all_day)
    .map((e) => ({ title: e.title, start: Math.max(0, minute(e.start)), end: Math.min(24 * 60, minute(e.end)), join: e.join, context: e.context }))
    .filter((e) => e.end > e.start);
  for (const e of meetings) { from = Math.min(from, e.start); to = Math.max(to, e.end); }
  const isToday = day === todayIso();
  const nowM = isToday ? minute(now()) : -1;
  const tasks = S.items.filter((i) => i.status === "open" && inContext(i) && i.planned_day === day && i.planned_time)
    .map((i) => { const e = estimateOf(i); const start = minOf(i.planned_time); return { item: i, start, end: start + e.m, est: e }; })
    .sort((a, b) => a.start - b.start);
  // free: the hours (from now, today) minus meetings
  const open = Math.max(from, isToday ? Math.ceil(nowM / 5) * 5 : from);
  const cut = (spans, blocks) => {
    let out = spans;
    for (const b of blocks) {
      out = out.flatMap(([a, z]) => (b.end <= a || b.start >= z ? [[a, z]] : [[a, b.start], [b.end, z]].filter(([x, y]) => y - x > 0)));
    }
    return out;
  };
  const freeSpans = cut(open < to ? [[open, to]] : [], meetings);
  const free = freeSpans.reduce((t, [a, z]) => t + z - a, 0);
  const plannedLeft = tasks.reduce((t, x) => t + Math.max(0, Math.min(x.end, to) - Math.max(x.start, open)), 0);
  const gaps = cut(freeSpans, tasks).filter(([a, z]) => z - a >= PLAN_SNAP);
  return { day, from, to, nowM, open, meetings, tasks, free, planned: plannedLeft, gaps, isToday };
}

function planSummary(p) {
  if (!p.free && !p.planned) return p.isToday && p.nowM >= p.to ? "Your hours are over for today." : "No free time in your hours.";
  const spare = p.free - p.planned;
  return `${mins(p.free)} free, ${p.planned ? `${mins(p.planned)} planned, ` : ""}${spare >= 0 ? `${mins(spare)} to spare` : `${mins(-spare)} more than fits`}`;
}

/* The tasks to fit in: planned for the day (or earlier, or in focus, or due by then) first, then the rest. */
function planCandidates(day) {
  const open = S.items.filter((i) => i.status === "open" && inContext(i) && !(i.planned_day === day && i.planned_time));
  const now_ = open.filter((i) => (i.planned_day && i.planned_day <= day) || i.focus || (i.due && dueDay(i.due) <= day));
  const rest = open.filter((i) => !now_.includes(i));
  return { now_, rest };
}

async function placeTask(day, item, minute) {
  await act("POST", "api/plan", { day, slots: [{ item: item.id, time: minute == null ? null : hhmmOf(minute) }] },
    minute == null ? `${item.title}: time taken off` : `${item.title} at ${timeLabel(minute)}`);
}

/* Fill the gaps, in order: each task planned for the day goes in the first gap it fits. */
function fillPlan(p, list) {
  const gaps = p.gaps.map(([a, z]) => [a, z]);
  const slots = [];
  for (const item of list) {
    const m = estimateOf(item).m;
    const g = gaps.find(([a, z]) => z - a >= m);
    if (!g) continue;
    const at = Math.ceil(g[0] / 5) * 5;
    if (g[1] - at < m) continue;
    slots.push({ item: item.id, time: hhmmOf(at) });
    g[0] = at + m;
  }
  return slots;
}

function openPlanner(day = todayIso()) {
  const dlg = connectDialog();
  ui.planDay = day;
  ui.planPick = null;  // a task tapped, waiting for a time
  dlg.classList.add("planner");
  dlg.addEventListener("close", () => { dlg.classList.remove("planner"); ui.planDay = null; }, { once: true });
  drawPlanner();
  if (!dlg.open) dlg.showModal();
}

/* Redraw the planner if it's open (after anything changes). */
function drawPlanner() {
  const dlg = connectDialog();
  const day = ui.planDay;
  if (!day) return;
  const p = dayPlan(day);
  const { now_, rest } = planCandidates(day);
  const PX = window.innerWidth < 600 ? 1.1 : 1.3;  // pixels a minute
  const top = Math.floor(p.from / 60) * 60;
  const bottom = Math.ceil(p.to / 60) * 60;
  const y = (m) => (m - top) * PX;
  const tl = el("div", { class: "pl-timeline", style: { height: `${(bottom - top) * PX}px` }, "aria-label": "Your day" });
  for (let h = top; h <= bottom; h += 60) tl.append(el("div", { class: "pl-hour", style: { top: `${y(h)}px` } }, el("span", {}, timeLabel(h))));
  tl.append(el("div", { class: "pl-hours", style: { top: `${y(p.from)}px`, height: `${(p.to - p.from) * PX}px` } }),
    el("div", { class: "pl-lanes", "aria-hidden": "true" }, el("span", {}, "Meetings"), el("span", {}, "Your tasks")));
  for (const [a, z] of p.gaps) {
    tl.append(el("button", { type: "button", class: "pl-gap", style: { top: `${y(a)}px`, height: `${(z - a) * PX}px` },
      "aria-label": `${mins(z - a)} free from ${timeLabel(a)}`, onclick: (e) => tapTimeline(e, a) },
    el("span", {}, `${mins(z - a)} free`)));
  }
  for (const e of p.meetings) {
    const short = (e.end - e.start) * PX < 34;  // too short for two lines: one line, name first
    tl.append(el("div", { class: `pl-ev ev-${e.context}${short ? " short" : ""}`, style: { top: `${y(e.start)}px`, height: `${Math.max((e.end - e.start) * PX, 18)}px` },
      title: `${e.title}, ${timeLabel(e.start)} to ${timeLabel(e.end)}` },
    el("b", {}, e.title), el("small", {}, short ? timeLabel(e.start) : `${timeLabel(e.start)} to ${timeLabel(e.end)}`)));
  }
  for (const t of p.tasks) {
    const clash = p.meetings.some((e) => e.start < t.end && e.end > t.start);
    const short = t.est.m * PX < 34;
    const b = el("div", { class: `pl-task${clash ? " clash" : ""}${short ? " short" : ""}${ui.planPick === t.item.id ? " picked" : ""}`, tabindex: "0",
      style: { top: `${y(t.start)}px`, height: `${Math.max(t.est.m * PX, 22)}px` }, "data-id": t.item.id,
      title: clash ? "Overlaps a meeting" : `${t.item.title}, ${mins(t.est.m)}` },
    el("b", {}, t.item.title), el("small", {}, `${timeLabel(t.start)}, ${mins(t.est.m)}${t.est.guess ? " (a guess)" : ""}${clash ? ". Overlaps a meeting" : ""}`),
    iconButton("close", `Take the time off ${t.item.title}`, (ev) => { ev.stopPropagation(); placeTask(day, t.item, null); }));
    b.addEventListener("pointerdown", (ev) => planDragStart(ev, t.item, "block"));
    b.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowUp" || ev.key === "ArrowDown") { ev.preventDefault(); placeTask(day, t.item, Math.max(0, t.start + (ev.key === "ArrowUp" ? -PLAN_SNAP : PLAN_SNAP))); }
      if (ev.key === "Delete" || ev.key === "Backspace") placeTask(day, t.item, null);
    });
    tl.append(b);
  }
  if (p.isToday && p.nowM >= top && p.nowM <= bottom) tl.append(el("div", { class: "pl-now", style: { top: `${y(p.nowM)}px` } }, el("span", {}, timeLabel(p.nowM))));
  tl.addEventListener("click", (e) => { if (e.target === tl || e.target.classList.contains("pl-hours") || e.target.closest(".pl-hour")) tapTimeline(e); });
  tl.dataset.top = top;
  tl.dataset.px = PX;

  const estPick = (item) => {
    const e = estimateOf(item);
    const choices = [15, 30, 45, 60, 90, 120, 180, 240];
    if (!choices.includes(e.m)) choices.push(e.m);
    return el("select", { class: "pl-est", "aria-label": `How long ${item.title} takes`, title: `Estimate: ${e.from}`,
      onclick: (ev) => ev.stopPropagation(), onpointerdown: (ev) => ev.stopPropagation(),
      onchange: (ev) => act("PATCH", `api/items/${item.id}`, { estimate: Number(ev.target.value) }, `${item.title}: about ${mins(Number(ev.target.value))}`) },
    choices.sort((a, b) => a - b).map((m) => el("option", { value: m, selected: m === e.m }, `${mins(m)}${m === e.m && e.guess ? "?" : ""}`)));
  };
  const card = (item) => {
    const li = el("li", { class: `pl-card${ui.planPick === item.id ? " picked" : ""}`, tabindex: "0", "data-id": item.id,
      "aria-pressed": String(ui.planPick === item.id),
      onkeydown: (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pickForPlan(item); } } },
    el("span", { class: "t" }, item.title, el("small", {}, [item.importance === "critical" ? "Critical" : item.importance === "high" ? "High" : null,
      item.due ? `Due ${dueText(item.due)}` : null, item.planned_day && item.planned_day < day ? "Carried over" : null].filter(Boolean).join(", "))),
    estPick(item));
    li.addEventListener("pointerdown", (ev) => planDragStart(ev, item, "list"));
    return li;
  };
  const more = !!ui.showAll.planMore;
  const slots = fillPlan(p, now_);
  const list = el("div", { class: "pl-list" },
    el("h3", {}, "To fit in"),
    now_.length ? el("ul", {}, now_.map(card)) : el("p", { class: "empty" }, "Nothing planned for the day without a time."),
    rest.length ? button("text", more ? "Fewer tasks" : `Other tasks (${rest.length})`, () => { ui.showAll.planMore = !more; drawPlanner(); }, { icon: more ? "expand_less" : "expand_more" }) : null,
    more ? el("ul", {}, rest.slice(0, 40).map(card)) : null,
    el("p", { class: "pl-help" }, ui.planPick ? "Now tap a time on the day." : "Drag a task onto your day, or tap it and then tap a time."));
  dlg.replaceChildren(
    el("div", { class: "wizard-head" }, el("h2", { id: "connect-title" }, day === todayIso() ? "Plan today" : `Plan ${dayName(day)}`), iconButton("close", "Close", closeConnect)),
    el("div", { class: "pl-summary", "aria-live": "polite" }, el("strong", {}, planSummary(p)),
      el("span", { class: "pl-actions" },
        slots.length ? button("tonal", `Fill the gaps (${slots.length})`, () => act("POST", "api/plan", { day, slots }, `Planned ${slots.length} task${slots.length > 1 ? "s" : ""}`), { icon: "bolt" }) : null,
        p.tasks.length ? button("text", "Clear the plan", () => act("POST", "api/plan", { day, slots: p.tasks.map((t) => ({ item: t.item.id, time: null })) }, "Plan cleared")) : null)),
    el("div", { class: "wizard-body pl-body" }, list, el("div", { class: "pl-day" }, tl)));
}

function pickForPlan(item) {
  ui.planPick = ui.planPick === item.id ? null : item.id;
  drawPlanner();
}

/* A tap on the day: the time under it, or the start of the gap tapped. */
function tapTimeline(e, at = null) {
  if (!ui.planPick) return;
  const item = S.items.find((i) => i.id === ui.planPick);
  if (!item) return;
  let minute = at;
  if (minute == null) {
    const tl = e.currentTarget.closest ? e.currentTarget.closest(".pl-timeline") || e.currentTarget : e.currentTarget;
    const r = tl.getBoundingClientRect();
    minute = Number(tl.dataset.top) + Math.round((e.clientY - r.top) / Number(tl.dataset.px) / PLAN_SNAP) * PLAN_SNAP;
  }
  ui.planPick = null;
  placeTask(ui.planDay, item, minute);
}

/* Dragging a task (from the list, or a block already on the day) to a time. A press without
   moving is a tap: it picks the task. */
function planDragStart(ev, item, from) {
  if (ev.button !== 0 || ev.target.closest("button, select, a")) return;
  const start = { x: ev.clientX, y: ev.clientY };
  let ghost = null;
  let preview = null;
  const tl = () => document.querySelector(".pl-timeline");
  const minuteAt = (y) => {
    const t = tl();
    const r = t.getBoundingClientRect();
    return Number(t.dataset.top) + Math.round((y - r.top) / Number(t.dataset.px) / PLAN_SNAP) * PLAN_SNAP;
  };
  const overTimeline = (x, y) => { const r = tl().getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  const move = (e) => {
    if (!ghost && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
    e.preventDefault();
    if (!ghost) {
      ghost = el("div", { class: "pl-ghost" }, item.title);
      document.querySelector("#connect").append(ghost);
      preview = el("div", { class: "pl-task preview" });
      tl().append(preview);
    }
    ghost.style.left = `${e.clientX + 12}px`;
    ghost.style.top = `${e.clientY + 8}px`;
    if (overTimeline(e.clientX, e.clientY)) {
      const m = minuteAt(e.clientY - (from === "block" ? 0 : 0));
      const px = Number(tl().dataset.px);
      preview.style.display = "";
      preview.style.top = `${(m - Number(tl().dataset.top)) * px}px`;
      preview.style.height = `${estimateOf(item).m * px}px`;
      preview.textContent = `${timeLabel(m)}, ${mins(estimateOf(item).m)}`;
    } else if (preview) preview.style.display = "none";
  };
  const up = (e) => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
    if (!ghost) { if (from === "list") pickForPlan(item); return; }
    ghost.remove();
    if (preview) preview.remove();
    if (overTimeline(e.clientX, e.clientY)) placeTask(ui.planDay, item, minuteAt(e.clientY));
    else if (from === "block" && e.clientX < tl().getBoundingClientRect().left) placeTask(ui.planDay, item, null);  // back onto the list
  };
  window.addEventListener("pointermove", move, { passive: false });
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}

export { dayPlan, drawPlanner, estimateOf, minOf, openPlanner, planSummary, timeLabel };
