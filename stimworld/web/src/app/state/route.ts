/* route (state)
   For: turning the address, such as #/week/2026-12-24, into the page to show.
   Remember: go to a page by setting location.hash, never by setting ui.view. #/health/medicine/3 opens a medicine's sheet. */
import { mondayOf, todayIso } from "./dates";
import { TITLES } from "./names";
import { changed, ui } from "./store";

export function route(): void {
  const [view, day, id] = (location.hash.replace(/^#\/?/, "") || "today").split("/");
  ui.view = TITLES[view] ? view : "today";
  ui.weekDay = ui.view === "week" && /^\d{4}-\d{2}-\d{2}$/.test(day || "") ? day : null;
  ui.medicine = ui.view === "health" && day === "medicine" && /^\d+$/.test(id || "") ? Number(id) : null;  // #/health/medicine/3
  if (ui.weekDay) ui.weekStart = mondayOf(ui.weekDay) === mondayOf(todayIso()) ? null : mondayOf(ui.weekDay);
  window.scrollTo({ top: 0 });
  changed();
}
