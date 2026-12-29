/* drag (state)
   For: picking a task up with a mouse, a pen or a finger, and putting it down in another place or list.
   Remember: lists mark where tasks can go with data-zone, and state/drop.ts says what each one does.
   Drawing waits while a task is held (see changed), and the row is put back where React left it before the next draw. */
import { openDialog } from "./dialogs";
import { act } from "./api";
import { dropInto, dropMany } from "./drop";
import { isPicked, picked } from "./selection";
import { beforeNextDraw, changed, S, ui } from "./store";
import { toast } from "./toast";
import { estimateOf, timeLabel } from "./estimates";
import { slotUnder } from "./slots";
import { minuteAt } from "./timegrid";
import type { Item } from "./types";

/** A zone is a list of tasks, or a day's schedule where the drop gives a time: an hours grid (data-time), or a list of rows (data-slots). */
type Zone = { el: HTMLElement; name: string; list: HTMLElement | null; time: boolean };
type Drag = { row: HTMLElement; item: Item; pointer: number; startX: number; startY: number; x: number; y: number; threshold: number; touch?: boolean; held?: Held };
/** What there is to know once the task has lifted off. */
type Held = { gap: HTMLElement; home: Zone | null; zone: Zone | null; grabX: number; grabY: number; frame: number; still: { x: number; y: number; timer: number }; target: HTMLElement | null };

const START_PX = { handle: 3, row: 6 };
const HOLD_TO_CONNECT_MS = 700;
const EDGE_PX = 90, UNDER_THE_BAR_PX = 120, SIDE_PX = 60;

let drag: Drag | null = null;
export const isHeld = () => drag !== null;

const isOpenRow = (row: HTMLElement) => Boolean(row.dataset.id) && !row.dataset.done;  // finished ones stay at the end
const rowsOf = (list: HTMLElement) => [...list.children] as HTMLElement[];
const idOf = (row: HTMLElement | undefined) => (row ? Number(row.dataset.id) : null);

function zoneOf(under: Element | null): Zone | null {
  const el = under?.closest<HTMLElement>("[data-zone]");
  return el ? { el, name: el.dataset.zone!, list: el.querySelector<HTMLElement>("ul[data-tasks]"), time: el.hasAttribute("data-time") || el.hasAttribute("data-slots") } : null;
}

function listen(on: boolean): void {
  if (on) {
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", escape, true);
  } else {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", cancel);
    window.removeEventListener("keydown", escape, true);
  }
}

function mayReorder(): boolean {
  if (ui.sort === "mine") return true;
  toast("Choose My order to drag tasks into your own order");
  return false;
}

/** A press on a task. It's picked up once it moves a little, so a click still opens it. A finger has to use the handle. */
export function dragStart(e: PointerEvent, row: HTMLElement, item: Item): void {
  if (drag || e.button !== 0) return;
  const pressed = e.target as Element, onHandle = Boolean(pressed.closest("[data-handle]"));
  if (!onHandle && (ui.sort !== "mine" || e.pointerType !== "mouse" || pressed.closest("button, a, input, textarea, select"))) return;
  if (!mayReorder()) return;
  if (onHandle) e.preventDefault();  // no selecting text or scrolling from the handle
  drag = { row, item, pointer: e.pointerId, startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, threshold: onHandle ? START_PX.handle : START_PX.row };
  listen(true);
}

/** Pick a task up at once, for a finger that has been held on it. */
export function pickUp(row: HTMLElement, item: Item, pointer: number, x: number, y: number): void {
  if (drag || !mayReorder()) return;
  drag = { row, item, pointer, startX: x, startY: y, x, y, threshold: 0, touch: true };
  listen(true);
  layout(drag, lift(drag));
  navigator.vibrate?.(12);
}

function lift(d: Drag): Held {
  const { row } = d, box = row.getBoundingClientRect();
  ui.dragging = true;
  const gap = document.createElement("li");
  gap.dataset.gap = "";
  gap.setAttribute("aria-hidden", "true");
  gap.style.height = `${box.height}px`;
  const home = zoneOf(row);
  row.before(gap);
  // out of the page's flow, so it floats free of its list but keeps its looks
  Object.assign(row.style, { position: "fixed", left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, margin: "0" });
  row.dataset.drag = "held";
  if (isPicked(d.item.id) && picked().length > 1) row.dataset.count = `${picked().length} tasks`;  // they all go together
  document.body.classList.add("is-dragging");
  d.held = {
    gap, home, zone: home, grabX: d.startX - box.left, grabY: d.startY - box.top, frame: requestAnimationFrame(scroll),
    still: { x: -1e4, y: -1e4, timer: 0 }, target: null,
  };
  return d.held;
}

function move(e: PointerEvent): void {
  if (!drag || e.pointerId !== drag.pointer) return;
  drag.x = e.clientX;
  drag.y = e.clientY;
  if (!drag.held && Math.hypot(drag.x - drag.startX, drag.y - drag.startY) < drag.threshold) return;
  e.preventDefault();
  layout(drag, drag.held ?? lift(drag));
}

/** The task follows the pointer, and the gap moves to the list and place under it. */
function layout(d: Drag, held: Held): void {
  d.row.style.left = `${d.x - held.grabX}px`;
  d.row.style.top = `${d.y - held.grabY}px`;
  if (overAnother(d, held)) return;
  const under = zoneOf(document.elementFromPoint(d.x, d.y));
  if (under?.list || under?.time) held.zone = under;
  showTime(held.zone?.time ? held.zone.el : null, d.y, d.item);
  const { gap, zone } = held, list = zone?.time ? null : zone?.list;
  if (!list || !zone) return;
  const putBefore = (next: Element | null) => { if (gap.parentElement !== list || gap.nextSibling !== next) list.insertBefore(gap, next); };
  if (zone.name === "done") { if (list.firstChild !== gap) list.prepend(gap); return; }  // finishing it: the order doesn't matter
  const rows = rowsOf(list).filter((r) => isOpenRow(r) && r !== d.row);
  // over the middle of a task in the same list the gap stays put, so that task can be held over and connected
  if (list === gap.parentElement && rows.some((r) => inMiddle(r, d.y))) return;
  const next = rows.find((r) => { const box = r.getBoundingClientRect(); return d.y < box.top + box.height / 2; });
  putBefore(next ?? rowsOf(list).find((r) => r.dataset.done) ?? null);
}

function inMiddle(row: HTMLElement, y: number): boolean {
  const box = row.getBoundingClientRect();
  return y > box.top + box.height * 0.3 && y < box.bottom - box.height * 0.3;
}

/** Holding a task still over another connects them instead of moving it. Says whether it's doing that now. */
function overAnother(d: Drag, held: Held): boolean {
  const { still } = held, moved = Math.hypot(d.x - still.x, d.y - still.y);
  if (held.target) {
    if (moved < 16) return true;
    letGoOfTarget(d, held);
  } else if (moved < 8) return false;
  clearTimeout(still.timer);
  still.x = d.x;
  still.y = d.y;
  still.timer = window.setTimeout(() => {
    const row = document.elementFromPoint(d.x, d.y)?.closest<HTMLElement>("li[data-id]");
    if (drag !== d || !row || row === d.row || !inMiddle(row, d.y) || !S.items.some((i) => i.id === idOf(row))) return;
    held.target = row;
    row.dataset.drag = "target";
    d.row.dataset.drag = "connecting";
  }, HOLD_TO_CONNECT_MS);
  return false;
}

function letGoOfTarget(d: Drag, held: Held): void {
  clearTimeout(held.still.timer);
  if (!held.target) return;
  delete held.target.dataset.drag;
  held.target = null;
  d.row.dataset.drag = "held";
}

/** Near the top or bottom the page scrolls, and near the sides a board marked data-board does. */
function scroll(): void {
  const d = drag, held = d?.held;
  if (!d || !held) return;
  const low = window.innerHeight - EDGE_PX;
  const down = d.y < UNDER_THE_BAR_PX ? -Math.ceil((UNDER_THE_BAR_PX - d.y) / 6) : d.y > low ? Math.ceil((d.y - low) / 6) : 0;
  if (down) { window.scrollBy(0, down); layout(d, held); }
  const board = document.querySelector("[data-board]");
  if (board && board.scrollWidth > board.clientWidth) {
    const box = board.getBoundingClientRect(), left = box.left + SIDE_PX, right = box.right - SIDE_PX;
    const inside = d.y > box.top && d.y < box.bottom;
    const across = inside && d.x < left ? -Math.ceil((left - d.x) / 4) : inside && d.x > right ? Math.ceil((d.x - right) / 4) : 0;
    if (across) { board.scrollLeft += across; layout(d, held); }
  }
  held.frame = requestAnimationFrame(scroll);
}

/** Stop dragging. With `keep` the task stays where it was dropped until the next draw, and otherwise it goes back. */
/** Over an hours grid: a line where the task would start (the grid draws it from data-dropping and --drop). */
/** Over a day's schedule: where the task would go and for how long. An hours grid draws a block of its length, a list a line between rows,
    both from data-dropping, data-at (the time it would get) and --drop / --drop-height. */
function showTime(zone: HTMLElement | null, y: number, item: Item | null): void {
  for (const el of document.querySelectorAll<HTMLElement>("[data-dropping]")) if (el !== zone) { delete el.dataset.dropping; delete el.dataset.at; }
  if (!zone || !item) return;
  const box = zone.getBoundingClientRect(), length = estimateOf(item).m;
  if (zone.hasAttribute("data-slots")) {
    const { minute, top } = slotUnder(zone, y, length);
    zone.style.setProperty("--drop", `${top - box.top}px`);
    zone.dataset.at = timeLabel(minute);
  } else {
    const from = Number(zone.dataset.from), to = Number(zone.dataset.to), scale = box.height / Math.max(1, to - from);
    const minute = minuteAt(box.top, box.height, from, to, y);
    zone.style.setProperty("--drop", `${(minute - from) * scale}px`);
    zone.style.setProperty("--drop-height", `${length * scale}px`);
    zone.dataset.at = timeLabel(minute);
  }
  zone.dataset.dropping = "";
}

function finish(d: Drag, keep: boolean): void {
  showTime(null, 0, null);
  listen(false);
  drag = null;
  const { row, held } = d;
  if (!held) return;
  letGoOfTarget(d, held);
  cancelAnimationFrame(held.frame);
  row.removeAttribute("style");
  delete row.dataset.drag;
  delete row.dataset.count;
  document.body.classList.remove("is-dragging");
  if (keep) {
    const list = row.parentElement!, next = row.nextSibling === held.gap ? held.gap.nextSibling : row.nextSibling;
    beforeNextDraw(() => { list.insertBefore(row, next); });
    held.gap.replaceWith(row);
  } else held.gap.remove();
  row.dataset.dragged = "1";  // the click that ends a drag doesn't open the task
  setTimeout(() => { delete row.dataset.dragged; }, 0);
  ui.dragging = false;
}
/** Draw what changed while the task was held. */
function catchUp(): void { if (ui.renderPending) changed(); }

function end(e: PointerEvent): void {
  const d = drag, held = d?.held;
  if (!d || e.pointerId !== d.pointer) return;
  if (!held) { finish(d, false); return; }
  if (held.target) {
    const other = S.items.find((i) => i.id === idOf(held.target!));
    finish(d, false);
    if (other) openDialog("pair", { item: d.item, other }); else catchUp();
    return;
  }
  const { gap, zone, home } = held;
  const rows = zone?.list ? rowsOf(zone.list).filter((r) => r === gap || (isOpenRow(r) && r !== d.row)) : [];
  const at = rows.indexOf(gap), after = idOf(rows[at - 1]), before = at < 0 ? null : idOf(rows[at + 1]);
  const sameList = zone?.el === home?.el && !zone?.time;
  const unmoved = sameList && (gap.nextSibling === d.row || d.row.nextSibling === gap);
  const point = { x: d.x, y: d.y };
  finish(d, true);
  if (unmoved || !zone) { catchUp(); return; }
  const drop = zone.time ? { from: home?.name, to: zone.name, after: null, before: null, point } : { from: home?.name, to: zone.name, after, before, sameList, point };
  const many = isPicked(d.item.id) && picked().length > 1 ? picked().map((id) => S.items.find((i) => i.id === id)).filter((i): i is Item => Boolean(i)) : null;
  (many ? dropMany(many, drop) : dropInto(d.item, drop)).catch(changed);  // picked tasks go together
}

function cancel(): void {
  if (!drag) return;
  const { held } = drag;
  finish(drag, false);
  if (held) catchUp();
}

function escape(e: KeyboardEvent): void {
  if (e.key !== "Escape" || !drag) return;
  e.preventDefault();
  e.stopPropagation();
  cancel();
}

/** Move a task up or down one place in its list, with the keys. */
export async function nudge(item: Item, step: -1 | 1, row: HTMLElement): Promise<void> {
  const rows = rowsOf(row.parentElement!).filter(isOpenRow), beside = idOf(rows[rows.indexOf(row) + step]);
  if (beside === null) return;
  await act("POST", "api/order", { item_id: item.id, [step < 0 ? "before_id" : "after_id"]: beside });
  document.querySelector<HTMLElement>(`li[data-id="${item.id}"]`)?.focus();
}

// while a finger holds a task, it moves the task and not the page
document.addEventListener("touchmove", (e) => { if (drag?.held && drag.touch) e.preventDefault(); }, { passive: false });
