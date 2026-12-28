/* carried (panel)
   For: what the end of the week's replay does with a task that carried over: plan it for the week after (never in the past), send it back to the Inbox, or drop it.
   Remember: Stimworld is told first; the card shows what was done once it says yes. */
import { changed } from "../world/changes";
import { liveApi } from "../world/live";
import { REPLAY } from "../world/replay";
import { toast } from "../world/toast";

export type CarriedWay = "next" | "inbox" | "drop";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const noon = (day: string) => new Date(`${day}T12:00:00`);

export function nextMonday(week: string): string {
  const d = noon(week);
  d.setDate(d.getDate() + 7);
  return iso(d);
}

/** Where "plan it" puts a task: the week after the one replayed, or this week if that's already gone. */
export function planWeek(week: string, today: string): { monday: string; label: "This week" | "Next week" } {
  const t = noon(today);
  t.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  const thisMonday = iso(t), after = nextMonday(week);
  return after > thisMonday ? { monday: after, label: "Next week" } : { monday: thisMonday, label: "This week" };
}

export async function handleCarried(id: number, way: CarriedWay, week: string, today: string): Promise<void> {
  const json = (method: string, body?: unknown) => ({ method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  try {
    const { monday } = planWeek(week, today), d = noon(monday);
    if (way === "next") await liveApi(`api/items/${id}`, json("PATCH", { planned_day: null, planned_week: monday }));
    else if (way === "inbox") await liveApi(`api/items/${id}/inbox`, json("POST", { back: true }));
    else await liveApi(`api/items/${id}/archive`, json("POST"));
    REPLAY.handled[id] = way === "next" ? `Planned for the week of ${d.getDate()} ${MONTHS[d.getMonth()]}` : way === "inbox" ? "Back in the Inbox" : "Dropped";
  } catch {
    toast("Stimworld didn't take that: try again");
  }
  changed();
}
