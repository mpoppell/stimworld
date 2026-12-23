import { completeTask as completeItem } from "../../app/state/tasks";
import { act } from "../../app/state/api";
import { addDays, dayName, mondayOf, shortDate, todayIso } from "../../app/state/dates";
import { streamById } from "../../app/state/filters";
import { S, beforeNextDraw, changed as render, ui } from "../../app/state/store";
import { toast } from "../../app/state/toast";
import { el, icon, iconButton, isPhone, outlined } from "../atoms/dom.js";
import { closePanel } from "../organisms/task-sheet.js";
import { closeConnect, connectDialog, openConnectChoice } from "../organisms/connect-dialog.js";
import { drawPlanner, openPlanner } from "../organisms/planner.js";


/* Drag to reorder, with a mouse, a pen or a finger, in every list of tasks.
   Mouse: drag the task itself or its handle. Touch: drag the handle, so the list still scrolls.
   The task lifts and follows the pointer; a gap shows where it will land. Dropping it in another
   list changes the task to match that list (see dropInto). */
let drag = null;
const DRAG_START_PX = { handle: 3, row: 6 };

function dragStart(e, li, item) {
  if (drag || e.button !== 0) return;
  if (ui.sort !== "mine") {
    if (e.target.closest("[data-handle]")) toast("Choose My order to drag tasks into your own order");
    return;
  }
  const onHandle = !!e.target.closest("[data-handle]");
  if (!onHandle && (e.pointerType !== "mouse" || e.target.closest("button, a, input, textarea, select"))) return;
  if (onHandle) e.preventDefault();  // no text selection or scrolling from the handle
  drag = { li, item, pointer: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY,
           active: false, threshold: onHandle ? DRAG_START_PX.handle : DRAG_START_PX.row };
  window.addEventListener("pointermove", dragMove);
  window.addEventListener("pointerup", dragEnd);
  window.addEventListener("pointercancel", dragCancel);
  window.addEventListener("keydown", dragKey, true);
}

/** A task that can be dropped beside: finished ones stay at the end. */
function isOpenRow(r) { return !!r.dataset.id && !r.dataset.done; }

function zoneOf(node) {
  const z = node && node.closest("[data-zone]");
  return z ? { el: z, name: z.dataset.zone, list: z.querySelector("ul[data-tasks]") } : null;
}

function dragActivate() {
  const d = drag;
  const box = d.li.getBoundingClientRect();
  d.active = true;
  ui.dragging = true;
  d.home = zoneOf(d.li);
  d.dx = d.x - box.left;
  d.dy = d.y - box.top;
  d.gap = el("li", { "data-gap": true, "aria-hidden": "true", style: { height: `${box.height}px` } });
  d.li.before(d.gap);
  Object.assign(d.li.style, { position: "fixed", left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, margin: "0" });
  d.li.dataset.drag = "held";  // fixed-position, so it floats free of its list but keeps its looks
  document.body.classList.add("is-dragging");
  d.zone = d.home;
  d.raf = requestAnimationFrame(dragScroll);
}

function dragMove(e) {
  const d = drag;
  if (!d || e.pointerId !== d.pointer) return;
  d.lastX = e.clientX;
  d.lastY = e.clientY;
  if (!d.active) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < d.threshold) return;
    dragActivate();
  }
  e.preventDefault();
  dragLayout();
}

/* The task follows the pointer; the gap moves to the list and place under it. */
function dragLayout() {
  const d = drag;
  d.li.style.left = `${d.lastX - d.dx}px`;
  d.li.style.top = `${d.lastY - d.dy}px`;
  if (connectHover()) return;
  const under = zoneOf(document.elementFromPoint(d.lastX, d.lastY));
  if (under && under.list) d.zone = under;
  const list = d.zone && d.zone.list;
  if (!list) return;
  if (d.zone.name === "done") {  // completing: order doesn't matter, go to the top
    if (list.firstChild !== d.gap) list.prepend(d.gap);
    return;
  }
  const rows = [...list.children].filter((r) => isOpenRow(r) && r !== d.li);
  // over the middle of a task in the same list: leave the gap be, so the task stays put to hold over and connect
  if (list === d.gap.parentElement && rows.some((r) => inMiddle(r, d.lastY))) return;
  let before = null;
  for (const r of rows) {
    const b = r.getBoundingClientRect();
    if (d.lastY < b.top + b.height / 2) { before = r; break; }
  }
  if (before) { if (d.gap.nextSibling !== before) before.before(d.gap); }
  else {
    const firstDone = [...list.children].find((r) => r.dataset.done);
    if (firstDone) { if (d.gap.nextSibling !== firstDone) firstDone.before(d.gap); }
    else if (list.lastChild !== d.gap) list.append(d.gap);
  }
}

/* Hold a dragged task still over another task to connect them instead of moving it. */
const CONNECT_HOLD_MS = 700;
function inMiddle(r, y) {
  const b = r.getBoundingClientRect();
  return y > b.top + b.height * 0.3 && y < b.bottom - b.height * 0.3;
}
function connectHover() {
  const d = drag;
  const moved = Math.hypot(d.lastX - (d.holdX ?? -1e4), d.lastY - (d.holdY ?? -1e4));
  if (d.connect) {
    if (moved < 16) return true;
    connectClear(d);
  } else if (moved < 8) return false;
  clearTimeout(d.holdTimer);
  d.holdX = d.lastX;
  d.holdY = d.lastY;
  d.holdTimer = setTimeout(() => {
    if (drag !== d || !d.active) return;
    const hit = document.elementFromPoint(d.lastX, d.lastY);
    const r = hit && hit.closest("li[data-id]");
    if (!r || r === d.li || !inMiddle(r, d.lastY) || !S.items.some((i) => i.id === Number(r.dataset.id))) return;
    d.connect = r;
    r.dataset.drag = "target";
    d.li.dataset.drag = "connecting";
  }, CONNECT_HOLD_MS);
  return false;
}
function connectClear(d) {
  clearTimeout(d.holdTimer);
  if (!d.connect) return;
  delete d.connect.dataset.drag;
  d.li.dataset.drag = "held";
  d.connect = null;
}

/* Scroll the page when dragging near the top or bottom edge. */
function dragScroll() {
  const d = drag;
  if (!d || !d.active) return;
  const edge = 90;
  const top = 120;  // under the app bar
  let v = 0;
  if (d.lastY < top) v = -Math.ceil((top - d.lastY) / 6);
  if (d.lastY > window.innerHeight - edge) v = Math.ceil((d.lastY - (window.innerHeight - edge)) / 6);
  if (v) { window.scrollBy(0, v); dragLayout(); }
  // the week board scrolls sideways on narrower screens: follow the pointer to its edges
  const board = document.querySelector(".week-board");
  if (board && board.scrollWidth > board.clientWidth) {
    const b = board.getBoundingClientRect();
    let h = 0;
    if (d.lastY > b.top && d.lastY < b.bottom) {
      if (d.lastX < b.left + 60) h = -Math.ceil((b.left + 60 - d.lastX) / 4);
      if (d.lastX > b.right - 60) h = Math.ceil((d.lastX - (b.right - 60)) / 4);
    }
    if (h) { board.scrollLeft += h; dragLayout(); }
  }
  d.raf = requestAnimationFrame(dragScroll);
}

function dragCleanup(keep) {
  const d = drag;
  window.removeEventListener("pointermove", dragMove);
  window.removeEventListener("pointerup", dragEnd);
  window.removeEventListener("pointercancel", dragCancel);
  window.removeEventListener("keydown", dragKey, true);
  drag = null;
  if (!d || !d.active) return d;
  connectClear(d);
  cancelAnimationFrame(d.raf);
  d.li.removeAttribute("style");
  delete d.li.dataset.drag;
  document.body.classList.remove("is-dragging");
  if (keep) {
    // stay where it was dropped, until the next draw puts it there for good. React must find it where it left it.
    const list = d.li.parentElement, next = d.li.nextSibling === d.gap ? d.gap.nextSibling : d.li.nextSibling;
    beforeNextDraw(() => list.insertBefore(d.li, next));
    d.gap.replaceWith(d.li);
  }
  else d.gap.remove();                // it never left its place
  d.li.dataset.dragged = "1";  // the click that ends a drag doesn't open the task
  setTimeout(() => { delete d.li.dataset.dragged; }, 0);
  ui.dragging = false;
  return d;
}

function dragEnd(e) {
  if (!drag || e.pointerId !== drag.pointer) return;
  const d = drag;
  if (!d.active) { dragCleanup(); return; }
  if (d.connect) {
    const other = S.items.find((i) => i.id === Number(d.connect.dataset.id));
    dragCleanup(false);
    if (other) openConnectChoice(d.item, other);
    else if (ui.renderPending) render();
    return;
  }
  const zone = d.zone;
  const rows = zone && zone.list ? [...zone.list.children].filter((r) => r === d.gap
    || (isOpenRow(r) && r !== d.li)) : [];
  const at = rows.indexOf(d.gap);
  const prev = at > 0 ? rows[at - 1] : null;
  const next = at >= 0 && at < rows.length - 1 ? rows[at + 1] : null;
  const sameList = zone && d.home && zone.el === d.home.el;
  const unmoved = sameList && (d.gap.nextSibling === d.li || d.li.nextSibling === d.gap);
  dragCleanup(true);
  if (unmoved) { if (ui.renderPending) render(); return; }
  if (!zone) { if (ui.renderPending) render(); return; }
  dropInto(d.item, d.home ? d.home.name : null, zone.name, prev ? Number(prev.dataset.id) : null, next ? Number(next.dataset.id) : null, sameList)
    .catch(() => render());
}

/* What a drop means: where it lands in the shared order, and what changes about the task.
   Today: Focus focuses it, Today plans it for today, Done completes it, Coming up plans it for the
   day of the task it lands next to. Streams: moves it from the stream it came from to this one. */
async function dropInto(item, from, to, prevId, nextId, sameList) {
  const order = prevId !== null ? { item_id: item.id, after_id: prevId }
    : nextId !== null ? { item_id: item.id, before_id: nextId } : null;
  if (sameList || to === "wall" || to === "carried") {
    if (order) await act("POST", "api/order", order);
    else if (ui.renderPending) render();
    return;
  }
  if (to === "done") {
    await act("POST", `api/items/${item.id}/complete`, undefined, `Completed ${item.title}`);
    return;
  }
  let message = null;
  if (to === "focus") {
    await act("POST", `api/items/${item.id}/markers`, { focus: true });
    message = `${item.title} is a focus task today`;
  } else if (to === "today") {
    if (item.focus) await act("POST", `api/items/${item.id}/markers`, { focus: false });
    if (item.planned_day !== todayIso()) await act("PATCH", `api/items/${item.id}`, { planned_day: todayIso() });
    message = `Planned ${item.title} for today`;
  } else if (to === "upcoming") {
    const near = S.items.find((i) => i.id === prevId) || S.items.find((i) => i.id === nextId);
    const day = near && near.planned_day > todayIso() ? near.planned_day : addDays(todayIso(), 1);
    if (item.focus) await act("POST", `api/items/${item.id}/markers`, { focus: false });
    await act("PATCH", `api/items/${item.id}`, { planned_day: day });
    message = `Planned ${item.title} for ${dayName(day).toLowerCase() === "tomorrow" ? "tomorrow" : dayName(day)}`;
  } else if (to.startsWith("day:")) {
    const day = to.slice(4);
    if (item.focus && day !== todayIso()) await act("POST", `api/items/${item.id}/markers`, { focus: false });
    await act("PATCH", `api/items/${item.id}`, { planned_day: day });
    message = `Planned ${item.title} for ${day === todayIso() ? "today" : dayName(day) === "Tomorrow" ? "tomorrow" : new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" })}`;
  } else if (to.startsWith("week:")) {
    if (item.focus) await act("POST", `api/items/${item.id}/markers`, { focus: false });
    await act("PATCH", `api/items/${item.id}`, { planned_day: null, planned_week: to.slice(5) });
    message = `Planned ${item.title} for ${to.slice(5) === mondayOf(todayIso()) ? "this week" : `the week of ${shortDate(to.slice(5))}`}`;
  } else if (to === "unplanned") {
    if (item.focus) await act("POST", `api/items/${item.id}/markers`, { focus: false });
    await act("PATCH", `api/items/${item.id}`, { planned_day: null, planned_week: null });
    message = `${item.title} isn't planned now`;
  } else if (to.startsWith("stream:")) {
    const target = Number(to.slice(7));
    const source = from && from.startsWith("stream:") ? Number(from.slice(7)) : null;
    const streams = [...new Set([...item.streams.filter((x) => x !== source), target])];
    const primary = item.primary_stream_id === source || !streams.includes(item.primary_stream_id) ? target : item.primary_stream_id;
    await act("PATCH", `api/items/${item.id}`, { streams, primary_stream: primary });
    const t = streamById(target);
    message = `Moved ${item.title} to ${t ? t.name : "that stream"}`;
  }
  if (order) await act("POST", "api/order", order);
  toast(message);
}

function dragCancel() {
  if (dragCleanup(false) && ui.renderPending) render();
}

function dragKey(e) {
  if (e.key === "Escape" && drag) { e.preventDefault(); e.stopPropagation(); dragCancel(); }
}

function nudge(item, dir, li) {
  const rows = [...li.parentElement.children].filter(isOpenRow);
  const target = rows[rows.indexOf(li) + dir];
  if (!target) return;
  const body = dir < 0 ? { item_id: item.id, before_id: Number(target.dataset.id) } : { item_id: item.id, after_id: Number(target.dataset.id) };
  act("POST", "api/order", body).then(() => {
    const again = document.querySelector(`li[data-id="${item.id}"]`);
    if (again) again.focus();
  });
}


/* ================= touch: swipe a task, or hold it to drag =================
   Swipe right to complete (or restore a done one), left to plan it. A short swipe springs back.
   Press and hold (still) to pick it up and drag it, as with the handle. Up and down scrolls. */
const SWIPE_FIRE = 0.33;  // of the row's width
const HOLD_MS = 450;

function touchRow(e, li, item) {
  if (drag || e.target.closest("button, a, input, select, textarea")) return;
  const s = { x: e.clientX, y: e.clientY, id: e.pointerId, mode: null, dx: 0 };
  const w = li.getBoundingClientRect().width;
  let bg = null;
  const cleanup = () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up);
    window.removeEventListener("pointercancel", up);
  };
  const hold = item.status === "open" ? setTimeout(() => {
    if (s.mode) return;
    if (ui.sort !== "mine") { toast("Choose My order to drag tasks into your own order"); return; }
    s.mode = "drag";
    cleanup();
    drag = { li, item, pointer: s.id, x: s.x, y: s.y, lastX: s.x, lastY: s.y, active: false, threshold: 0, touch: true };
    window.addEventListener("pointermove", dragMove);
    window.addEventListener("pointerup", dragEnd);
    window.addEventListener("pointercancel", dragCancel);
    window.addEventListener("keydown", dragKey, true);
    dragActivate();
    dragLayout();
    if (navigator.vibrate) navigator.vibrate(12);
  }, HOLD_MS) : null;
  const move = (ev) => {
    if (ev.pointerId !== s.id) return;
    const dx = ev.clientX - s.x;
    const dy = ev.clientY - s.y;
    if (!s.mode) {
      if (Math.hypot(dx, dy) < 10) return;
      clearTimeout(hold);
      if (Math.abs(dx) <= Math.abs(dy) * 1.3) { s.mode = "scroll"; cleanup(); return; }
      s.mode = "swipe";
      const r = li.getBoundingClientRect();
      bg = el("div", { class: "swipe-bg", "aria-hidden": "true",
        style: { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` } },
      el("span", { class: "l" }, icon(item.status === "done" ? "undo" : "check"), item.status === "done" ? "Restore" : "Complete"),
      el("span", { class: "r" }, "Plan", icon("schedule")));
      document.body.append(bg);
      li.dataset.drag = "swiped";
    }
    if (s.mode !== "swipe") return;
    s.dx = item.status === "done" ? Math.max(0, dx) : dx;  // a done task only swipes right, to restore
    li.style.transform = `translateX(${s.dx}px)`;
    bg.classList.toggle("right", s.dx > 0);
    bg.classList.toggle("left", s.dx < 0);
    bg.classList.toggle("armed", Math.abs(s.dx) > w * SWIPE_FIRE);
  };
  const up = (ev) => {
    if (ev.pointerId !== s.id) return;
    clearTimeout(hold);
    cleanup();
    if (s.mode !== "swipe") return;
    li.dataset.dragged = "1";
    setTimeout(() => { delete li.dataset.dragged; }, 60);
    const fire = ev.type === "pointerup" && Math.abs(s.dx) > w * SWIPE_FIRE;
    const settle = (to, then) => {
      li.style.transition = "transform 0.18s var(--md-ease)";
      li.style.transform = to ? `translateX(${to}px)` : "";
      setTimeout(() => {
        li.style.transition = "";
        if (bg) bg.remove();
        delete li.dataset.drag;
        if (then) then();
      }, 180);
    };
    if (fire && s.dx > 0) {
      settle(w, () => (item.status === "done"
        ? act("POST", `api/items/${item.id}/reopen`, undefined, `Restored ${item.title}`)
        : completeItem(item)).finally(() => { li.style.transform = ""; }));
    } else if (fire && s.dx < 0) {
      settle(0, () => openPlanMenu(item));
    } else settle(0);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  window.addEventListener("pointercancel", up);
}
// while a held task is being dragged, the finger moves it, not the page
document.addEventListener("touchmove", (e) => { if (drag && drag.active && drag.touch) e.preventDefault(); }, { passive: false });

/* Plan a task in a tap: a day, next week, a date, or a time today. */
function openPlanMenu(item) {
  const dlg = connectDialog();
  const set = (body, said) => { closeConnect(); act("PATCH", `api/items/${item.id}`, body, said); };
  const t = todayIso();
  const nextMonday = addDays(t, 7 - ((new Date(`${t}T12:00:00`).getDay() + 6) % 7));
  const opt = (text, sub, ic, fn) => el("li", {}, el("button", { type: "button", class: "state", onclick: fn }, icon(ic),
    el("span", { class: "t" }, text, sub ? el("small", {}, sub) : null)));
  const date = el("input", { type: "date", value: item.planned_day || "", "aria-label": "Pick a day",
    onchange: (e) => { if (e.target.value) set({ planned_day: e.target.value }, `${item.title}: ${dayName(e.target.value)}`); } });
  dlg.classList.add("plan-menu");
  dlg.addEventListener("close", () => dlg.classList.remove("plan-menu"), { once: true });
  dlg.replaceChildren(
    el("div", { class: "wizard-head" }, el("div", { class: "grab", "aria-hidden": "true" }),
      el("h2", { id: "connect-title" }, "When?", el("small", {}, item.title)), iconButton("close", "Close", closeConnect)),
    el("div", { class: "wizard-body" }, el("ul", { class: "pick-list choices" },
      opt("Today", null, "today", () => set({ planned_day: t }, `${item.title}: today`)),
      opt("At a time today", "Opens your day", "schedule", () => { closeConnect(); if (ui.view !== "today") location.hash = "#/today"; openPlanner(); ui.planPick = item.id; drawPlanner(); }),
      opt("Tomorrow", null, "event", () => set({ planned_day: addDays(t, 1) }, `${item.title}: tomorrow`)),
      opt("Next week", `Week of ${shortDate(nextMonday)}`, "view_week", () => set({ planned_week: nextMonday, planned_day: null }, `${item.title}: next week`)),
      item.planned_day || item.planned_week ? opt("No day", "Take it off the plan", "close", () => set({ planned_day: null, planned_week: null }, `${item.title}: no day`)) : null),
    outlined("Or pick a day", date)));
  if (!dlg.open) dlg.showModal();
}


/* On a phone the open task is a sheet from the bottom: half the screen to start, drag its top up
   for all of it, down to make it smaller or close it. Typing in it opens it fully. */
function sheetGestures(panel) {
  panel.addEventListener("focusin", (e) => {
    if (isPhone() && e.target.matches("input, textarea, select") && !ui.sheetFull) { ui.sheetFull = true; panel.classList.add("full"); }
  });
  panel.addEventListener("pointerdown", (e) => {
    if (!isPhone() || !e.target.closest(".head") || e.target.closest("button, a")) return;
    const y0 = e.clientY;
    const h0 = panel.getBoundingClientRect().height;
    panel.style.transition = "none";
    const move = (ev) => {
      const dy = ev.clientY - y0;
      panel.style.height = `${Math.max(120, Math.min(window.innerHeight, h0 - dy))}px`;
    };
    const up = (ev) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      panel.style.transition = "";
      panel.style.height = "";
      const dy = ev.clientY - y0;
      if (dy < -50) ui.sheetFull = true;
      else if (dy > 90 && ui.sheetFull && dy < h0 * 0.6) ui.sheetFull = false;
      else if (dy > 90) { closePanel(); return; }
      panel.classList.toggle("full", !!ui.sheetFull);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  });
}


/* Swipe across a day on a phone's Week for the day before or after. Tasks keep their own swipes. */
function daySwipe(col, days, day) {
  col.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch" || e.target.closest("li[data-id], button, a, input")) return;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const up = (ev) => {
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      const dx = ev.clientX - x0;
      if (ev.type !== "pointerup" || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(ev.clientY - y0) * 1.5) return;
      const next = days[days.indexOf(day) + (dx < 0 ? 1 : -1)];
      if (next) { ui.phoneDay = next; render(); }
      else { ui.weekStart = addDays(ui.weekStart || mondayOf(todayIso()), dx < 0 ? 7 : -7); ui.phoneDay = null; render(); }
    };
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  });
}

export { daySwipe, dragStart, nudge, openPlanMenu, sheetGestures, touchRow };
