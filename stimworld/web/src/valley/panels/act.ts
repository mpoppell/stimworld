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
  const earn = earns(t), stage = t.stage, focus = t.focus;
  const supplies = (more: number) => { DATA.points = Math.max(0, (DATA.points || 0) + more); if (EDIT.refreshSupplies) EDIT.refreshSupplies(); };
  const finish = () => { if (t.stage === "built") return; t.stage = "built"; t.focus = false; DATA.finished++; supplies(earn); setGreenGoal(greenR + 4); changed(); };
  const unfinish = (back: typeof stage, inFocus: typeof focus) => { if (t.stage !== "built") return; t.stage = back; t.focus = inFocus; DATA.finished--; supplies(-earn); setGreenGoal(greenR - 4); changed(); };
  /** Tells Stimworld. The valley follows straight away, and goes back to how it was if Stimworld refuses. */
  const post = (p: string, body?: unknown, refused?: () => void, sorry = "Stimworld didn't take that: try again") => {
    if (LIVE) liveApi(p, { method: "POST", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined })
      .then(() => setTimeout(refreshLiveNow, 600)).catch(() => { refused?.(); toast(sorry); });
  };
  if (what === "focus") post(`api/items/${id}/markers`, { focus: !t.focus }, () => { t.focus = focus; });
  else if (what === "shift") post(shift && shift.id === id ? "api/timer/stop" : "api/timer/start", shift && shift.id === id ? null : { item_id: id, mode: "pomodoro" });
  if (what === "done") {
    post(`api/items/${id}/complete`, null, () => unfinish(stage, focus));
    if (shift && shift.id === id) stopShift();
    finish(); supplyBurst(earn);
    toast(`Finished: ${t.title}. +${earn} ${earn === 1 ? "supply" : "supplies"}`, () => {
      unfinish(stage, focus); post(`api/items/${id}/reopen`, null, finish, "Stimworld didn't undo that: try Reopen");
    });
  } else if (what === "reopen") { unfinish("planned", focus); post(`api/items/${id}/reopen`, null, finish); }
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
