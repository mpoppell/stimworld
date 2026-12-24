/* list (panel)
   For: the list of today's tasks, and the colony tab.
   Remember: a row opens the card. */
import * as THREE from "three";
import { ctx, FOLD, selected, setCtxNow, setSideTab, shift, sideTab } from "../world/chosen";
import { DATA, isReclaimed, kw, pct, STAGE, SUPPLY } from "../world/day";
import { LIVE } from "../world/live";
import { $, esc } from "../world/page";
import type { Task } from "../world/types";
import { fly, HOME } from "../world/view";
import { ruins } from "../organisms/ruins/list";
import { act } from "./actions";
import { select } from "./card";

const TASK_META = (t: Task) => [t.stream, t.stage === "built" ? "done" : STAGE[t.stage].toLowerCase(), t.overdue && "overdue", t.waiting && `waiting on ${t.waiting}`,
  shift && shift.id === t.id && "shift on"].filter(Boolean).join(", ");
function taskRow(t: Task) {
  const done = t.stage === "built";
  return `<li class="row"><button class="tick${done ? " on" : ""}" type="button" data-${done ? "undo" : "done"}="${t.id}" aria-label="${done ? "Reopen" : "Finish"} ${esc(t.title)}"><span aria-hidden="true">${done ? "✓" : ""}</span></button>
    <button class="open" type="button" data-key="task:${t.id}"><span class="t">${esc(t.title)}<small>${esc(TASK_META(t))}</small></span>${t.focus ? '<span class="pin" aria-label="In focus">★</span>' : ""}</button></li>`;
}
export function drawList() {
  if (selected) { select(selected); return; } // the sidebar is showing something's details: refresh those instead
  const L = $("#list"); L.classList.remove("detail");
  const show = (t: { ctx: string }) => ctx === "both" || t.ctx === ctx, mine = DATA.tasks.filter(show);
  const focus = mine.filter((t) => t.focus && t.stage !== "built"), todo = mine.filter((t) => !t.focus && t.stage !== "built"), done = mine.filter((t) => t.stage === "built");
  const earned = LIVE && LIVE.today_points ? LIVE.today_points.total : 0;
  let html = `<div class="sideHead"><h2>Today in the colony</h2>
    <p class="sum">${[`${focus.length + todo.length} to do`, (() => { const c = mine.filter((t) => t.stage !== "built" && t.importance === "critical").length; return c && `${c} critical`; })(),
      (() => { const h = mine.filter((t) => t.stage !== "built" && t.importance === "high").length; return h && `${h} high`; })(), done.length && `${done.length} done`,
      earned && `${earned} ${earned === 1 ? "supply" : "supplies"} earned`].filter(Boolean).join(", ")}</p>
    <div class="tabs" role="tablist" aria-label="Sidebar">
      <button type="button" role="tab" data-tab="tasks" aria-selected="${sideTab === "tasks"}">Tasks</button>
      <button type="button" role="tab" data-tab="colony" aria-selected="${sideTab === "colony"}">Colony</button></div></div>`;
  if (sideTab === "tasks") {
    html += `<div class="seg" role="group" aria-label="Show tasks for">${[["home", "Home"], ["work", "Work"], ["both", "Both"]].map(([k, n]) =>
      `<button type="button" data-ctx="${k}" aria-pressed="${ctx === k}">${n}</button>`).join("")}</div>`;
    /* the same sections as Today in Stimworld: Focus, the day's schedule, Carried over, Also today, Done today, Coming up */
    const carried = todo.filter((t) => t.carried), rest = todo.filter((t) => !t.carried);
    const meet = (DATA.meetings || []).filter((m) => ctx === "both" || !m.ctx || m.ctx === ctx);
    const soon = (DATA.upcoming || []).filter((u) => show(u));
    if (focus.length) html += `<h3>Focus</h3><ul>${focus.map(taskRow).join("")}</ul>`;
    if (meet.length) html += `<h3>Schedule</h3><ul class="meet">${meet.map((m) =>
      `<li class="${m.now ? "now" : m.past ? "past" : ""}"><b>${esc(m.at)}</b><span>${esc(m.title)}${m.until ? `<small>until ${esc(m.until)}${m.now ? ", on now" : ""}</small>` : ""}</span></li>`).join("")}</ul>`;
    if (carried.length) html += `<h3>Carried over</h3><ul>${carried.map(taskRow).join("")}</ul>`;
    if (rest.length) html += `<h3>${focus.length ? "Also today" : "Today"}</h3><ul>${rest.map(taskRow).join("")}</ul>`;
    if (!focus.length && !todo.length) html += `<p class="empty">${done.length ? "All done for today." : `Nothing on Today${ctx !== "both" ? " for " + ctx : ""} yet.`} Plan tasks in Stimworld: each one you finish earns supplies to build with.</p>`;
    if (done.length) html += `<details class="done" data-fold="done"${FOLD.done ? " open" : ""}><summary>Done today (${done.length})</summary><ul>${done.map(taskRow).join("")}</ul></details>`;
    if (soon.length) html += `<details class="done" data-fold="soon"${FOLD.soon ? " open" : ""}><summary>Coming up this week (${soon.length})</summary><ul class="soon">${soon.map((u) =>
      `<li><span class="t">${esc(u.title)}<small>${esc(u.day)}${u.stream ? ", " + esc(u.stream) : ""}</small></span></li>`).join("")}</ul></details>`;
  } else {
    const nextRuin = ruins.findIndex((r) => !isReclaimed(r.R));
    const read: any[] = [DATA.water && ["Water", `${DATA.water.today} of ${DATA.water.goal || 8}`], ["Battery", pct(DATA.power.battery)], ["Solar", kw(DATA.power.solar)], ["Weather", DATA.weather || "—"], DATA.dee && ["Dee", DATA.dee[0].toUpperCase() + DATA.dee.slice(1)]].filter(Boolean);
    const due = DATA.doses.filter((x) => x.due && !x.taken).length, next = DATA.doses.find((x) => !x.taken);
    const placesList = [["stores", "Supplies", `${SUPPLY.n ?? 0} to build with, stacked by the hauler`], ["clinic", "Clinic", due ? `${due} dose${due > 1 ? "s" : ""} due now` : next ? `Next: ${next.name}, ${next.at}` : "All doses taken"],
      ["power", "Power plant", `Battery ${pct(DATA.power.battery)}`], ["plaza", "Meeting place", DATA.meetings.length ? `${DATA.meetings.length} meeting${DATA.meetings.length > 1 ? "s" : ""} today` : "No meetings today"],
      ["ruin:" + (nextRuin < 0 ? 0 : nextRuin), "Ruins", `${ruins.filter((r) => isReclaimed(r.R)).length} of ${ruins.length} reclaimed`], ["ship", "The hauler", "Daily checks"], ["oasis", "The spring", `Day ${DATA.day}`]];
    html += `<dl class="reads">${read.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      <ul>${placesList.map(([k, a, b]) => `<li><button class="open" type="button" data-key="${k}"><span class="t">${esc(a)}<small>${esc(b)}</small></span><span class="go" aria-hidden="true">›</span></button></li>`).join("")}</ul>`;

  }
  L.innerHTML = html;
  L.querySelectorAll("button[data-key]").forEach((b: any) => (b.onclick = () => select(b.dataset.key)));
  L.querySelectorAll("button[data-done]").forEach((b: any) => (b.onclick = () => act("done", +b.dataset.done)));
  L.querySelectorAll("button[data-undo]").forEach((b: any) => (b.onclick = () => act("reopen", +b.dataset.undo)));
  L.querySelectorAll("button[data-tab]").forEach((b: any) => (b.onclick = () => { setSideTab(b.dataset.tab); drawList(); L.querySelector(`[data-tab="${sideTab}"]`).focus(); }));
  L.querySelectorAll("button[data-ctx]").forEach((b: any) => (b.onclick = () => setCtx(b.dataset.ctx)));
  L.querySelectorAll("details[data-fold]").forEach((d: any) => (d.ontoggle = () => (FOLD[d.dataset.fold] = d.open)));
}
function setCtx(v: string) {
  setCtxNow(v);
  fly(ctx === "home" ? { target: new THREE.Vector3(-600, 0, 200), dist: 1700 } : ctx === "work" ? { target: new THREE.Vector3(640, 0, 20), dist: 1700 } : HOME);
  drawList(); const b = $("#list").querySelector(`[data-ctx="${v}"]`); if (b) b.focus();
}
export function toggleList(on?: boolean) { const l = $("#list"); const open = on ?? !l.classList.contains("on"); l.classList.toggle("on", open); document.body.classList.toggle("sheet", open); $("#phoneList").setAttribute("aria-expanded", String(open)); }
export function startList() {
  $("#phoneList").onclick = () => toggleList(true);
  drawList();
}
