/* act (panel)
   For: what the buttons on a task do: finish, reopen, focus and shift.
   Remember: Stimworld is told, and the valley changes straight away. */
import { changed } from "../world/changes";
import { setShift, shift } from "../world/chosen";
import { DATA, earns } from "../world/day";
import { LIVE, liveApi, refreshLiveNow } from "../world/live";
import { taskOf } from "../world/places";
import { greenR, setGreenGoal } from "../world/streets";
import { toast } from "../world/toast";
import { EDIT } from "../world/view";
import { supplyBurst } from "../organisms/lanterns";

export type TaskAction = "done" | "reopen" | "focus" | "shift";
export function act(what: TaskAction, id: number) {
  const t = taskOf(id)!;
  if (LIVE) { // tell Stimworld; the valley follows straight away, and Stimworld's change comes back on api/stream
    const post = (p: string, body?: unknown) => liveApi(p, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined })
      .then(() => setTimeout(refreshLiveNow, 600)).catch(() => toast("Stimworld didn't take that: try again"));
    if (what === "done") post(`api/items/${id}/complete`);
    else if (what === "reopen") post(`api/items/${id}/reopen`);
    else if (what === "focus") post(`api/items/${id}/markers`, { focus: !t.focus });
    else if (what === "shift") post(shift && shift.id === id ? "api/timer/stop" : "api/timer/start", shift && shift.id === id ? null : { item_id: id, mode: "pomodoro" });
  }
  const supplies = (more: number) => { DATA.points = Math.max(0, (DATA.points || 0) + more); if (EDIT.refreshSupplies) EDIT.refreshSupplies(); };
  if (what === "done") {
    const before = t.stage, focus = t.focus, earn = earns(t); t.stage = "built"; t.focus = false; DATA.finished++;
    if (shift && shift.id === id) stopShift();
    setGreenGoal(greenR + 4); supplyBurst(earn); supplies(earn);
    toast(`Finished: ${t.title}. +${earn} ${earn === 1 ? "supply" : "supplies"}`, () => {
      if (LIVE) liveApi(`api/items/${id}/reopen`, { method: "POST" }).then(() => setTimeout(refreshLiveNow, 600)).catch(() => toast("Stimworld didn't undo that: reopen it in Stimworld"));
      t.stage = before; t.focus = focus; DATA.finished--; supplies(-earn); setGreenGoal(greenR - 4); changed();
    });
  } else if (what === "reopen") { t.stage = "planned"; DATA.finished--; supplies(-earns(t)); setGreenGoal(greenR - 4); }
  else if (what === "focus") t.focus = !t.focus;
  else if (what === "shift") { if (shift && shift.id === id) stopShift(); else startShift(id); }
  changed();
}
function startShift(id: number) {
  const t = taskOf(id)!;
  if (t.stage !== "built") t.stage = "started";
  setShift({ id, end: performance.now() + 25 * 60 * 1000 });
}
export function stopShift() { setShift(null); changed(); }
