/* wellbeing (panel)
   For: logging a glass of water, taking a dose and putting its reminder back.
   Remember: it's logged in your Wellbeing Tracker first, and shows here once that's worked. */
import { changed } from "../world/changes";
import { applyWell, DATA } from "../world/day";
import { LIVE, liveApi } from "../world/live";
import { toast } from "../world/toast";
import type { Dose } from "../world/types";
import { rebuildClinic } from "../organisms/clinic";

const post = (path: string, body: unknown) => liveApi(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const refused = () => toast("Wellbeing didn't take that: try again");

export async function addWater() {
  const w = DATA.water; if (!w) return; const step = w.step || 1, more = { ...w, today: w.today + step };
  if (LIVE) { try { DATA.water = (await post("api/wellbeing/water", { amount: step })).water || more; } catch (e) { refused(); return; } }
  else DATA.water = more;
  toast(`Water logged: ${DATA.water!.today} of ${DATA.water!.goal || 8} ${DATA.water!.unit}`);
}

/* It answers like the reminder on your phone: Taken logs the dose (it counts towards the reminder and comes off the
   supply), and Snooze puts the reminder back 15 minutes. */
async function answer(body: unknown) {
  const d = await post("api/game/dose", body); Object.assign(LIVE, d); applyWell(d);
}
export async function takeDose(tracker?: number) {
  const x = DATA.doses.find((d) => String(d.tracker) === String(tracker) && !d.taken); if (!x) return;
  if (LIVE) { try { await answer({ tracker: x.tracker }); } catch (e) { refused(); return; } }
  else { x.taken = true; x.due = false; x.status = "taken"; }
  rebuildClinic(); changed(); toast(`${x.name} logged as taken`);
}
export async function snoozeDose(x: Dose) {
  if (LIVE) { try { await answer({ reminder: x.reminder, answer: "snooze" }); } catch (e) { refused(); return; } }
  x.due = false; changed(); toast(`${x.name}: reminder snoozed for 15 minutes`);
}
