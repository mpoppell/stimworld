/* actions (panel)
   For: what the buttons on a task do: finish, reopen, focus and shift.
   Remember: Stimworld is told, and the valley changes straight away. */
import { selected, setShift, shift } from "../world/chosen";
import { DATA, earns } from "../world/day";
import { LIVE, liveApi, refreshLiveNow } from "../world/live";
import { $ } from "../world/page";
import { taskOf } from "../world/places";
import { greenR, setGreenGoal } from "../world/streets";
import { EDIT } from "../world/view";
import { supplyBurst } from "../organisms/lanterns";
import { select } from "./card";
import { drawHud } from "./hud";
import { drawList } from "./list";
import { toast } from "./toast";

export function act(what: string, id: number) {
  const t = taskOf(id)!;
  if (LIVE) { // tell Stimworld; the valley follows straight away, and Stimworld's change comes back on api/stream
    const post = (p: string, body?: unknown) => liveApi(p, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined })
      .then(() => setTimeout(refreshLiveNow, 600)).catch(() => toast("Stimworld didn't take that: try again"));
    if (what === "done") post(`api/items/${id}/complete`);
    else if (what === "reopen") post(`api/items/${id}/reopen`);
    else if (what === "focus") post(`api/items/${id}/markers`, { focus: !t.focus });
    else if (what === "shift") post(shift && shift.id === id ? "api/timer/stop" : "api/timer/start", shift && shift.id === id ? null : { item_id: id, mode: "pomodoro" });
  }
  if (what === "done") {
    const before = t.stage, earn = earns(t); t.stage = "built"; t.focus = false; DATA.finished++; DATA.points = (DATA.points || 0) + earn;
    if (shift && shift.id === id) stopShift();
    setGreenGoal(greenR + 4); supplyBurst(earn); if (EDIT.refreshSupplies) EDIT.refreshSupplies(); drawList(); drawHud();
    toast(`Finished: ${t.title}. +${earn} ${earn === 1 ? "supply" : "supplies"}`, () => { if (LIVE) liveApi(`api/items/${id}/reopen`, { method: "POST" }).then(() => setTimeout(refreshLiveNow, 600)).catch(() => {}); t.stage = before; DATA.finished--; DATA.points -= earn; if (EDIT.refreshSupplies) EDIT.refreshSupplies(); setGreenGoal(greenR - 4); drawList(); drawHud(); if (selected === "task:" + id) select("task:" + id); });
  } else if (what === "reopen") { t.stage = "planned"; DATA.finished--; DATA.points = Math.max(0, (DATA.points || 0) - earns(t)); if (EDIT.refreshSupplies) EDIT.refreshSupplies(); setGreenGoal(greenR - 4); drawList(); drawHud(); }
  else if (what === "focus") { t.focus = !t.focus; drawList(); }
  else if (what === "shift") { if (shift && shift.id === id) stopShift(); else startShift(id); }
  if (selected === "task:" + id) select("task:" + id); else drawList(); // from the list, stay on the list
}
function startShift(id: number) {
  stopShift();
  const t = taskOf(id)!;
  if (t.stage !== "built") t.stage = "started";
  setShift({ id, end: performance.now() + 25 * 60 * 1000 });
  $("#shift").classList.add("on"); drawList();
}
export function stopShift() { setShift(null); const s = $("#shift"); if (s) s.classList.remove("on"); }
