/* route (state)
   For: turning the address into what's on screen: a tab of the tab row, such as #/v/table?group=col%3Aplanned, or Health, Settings or the wall.
   Remember: go somewhere by setting location.hash, never ui.view. The old addresses (#/today, #/week, #/streams, #/blueprint) move on to their tabs, as this device last showed them. #/health/medicine/3 opens a medicine's sheet. */
import { endPlanningAway } from "./planning";
import { fromQuery, tabAddress } from "./address";
import { isDay, mondayOf, todayIso } from "./dates";
import { isMonth } from "./month";
import { TITLES } from "./names";
import { saved } from "./saved";
import { changed, ui } from "./store";
import { currentTab, keepDraft, openTab, showSetup, snapshot } from "./tabs";

const PAGE_OF: Record<string, [view: string, streamsAs?: string]> = {
  board: ["streams", "list"], table: ["streams", "table"], list: ["list"], inbox: ["inbox"], tree: ["blueprint"], "things-table": ["blueprint"], map: ["blueprint"],
};
const OLD: Record<string, (day?: string) => string> = {
  today: () => `#/v/calendar/day/${todayIso()}`,
  week: (day) => (day && isDay(day) ? `#/v/calendar/day/${day}` : `#/v/calendar/week/${mondayOf(todayIso())}`),
  streams: () => (saved.get("sw-streams-as", "list") === "table" ? "#/v/table" : "#/v/board"),  // as this device last showed them
  blueprint: () => { const mode = saved.get("sw-bp-mode", "tree"); return mode === "tree" ? "#/v/blueprint" : `#/v/blueprint?mode=${mode}`; },
};

export function route(): void {
  const [path, query = ""] = location.hash.replace(/^#\/?/, "").split("?");
  const [first = "", ...rest] = path.split("/");
  if (!first || OLD[first]) { history.replaceState(null, "", OLD[first || "today"](rest[0])); return route(); }
  if (first === "v") openView(rest, query);
  else {
    ui.view = TITLES[first] ? first : "today";
    ui.medicine = ui.view === "health" && rest[0] === "medicine" && /^\d+$/.test(rest[1] || "") ? Number(rest[1]) : null;
  }
  endPlanningAway();
  window.scrollTo({ top: 0 });
  ui.picked = [];  // picks belong to the page they were made on
  changed();
}

function openView([id, sub, day]: string[], query: string): void {
  openTab(id);
  const tab = currentTab();
  ui.medicine = null;
  if (tab.type === "calendar") {
    const date = day && isDay(day) ? day : todayIso();
    const week = mondayOf(date) === mondayOf(todayIso()) ? null : mondayOf(date);
    if (sub === "month") Object.assign(ui, { view: "month", day: null, month: day && isMonth(day) ? day : null });
    else if (sub === "week") Object.assign(ui, { view: "week", day: null, weekStart: week });
    else Object.assign(ui, { view: "today", day: date === todayIso() ? null : date, weekStart: week });  // the Calendar's Day: today's page has the name "today"
  } else {
    const [view, as] = PAGE_OF[tab.type] ?? ["streams", "list"];
    ui.view = view;
    if (as) ui.streamsAs = as;
  }
  if (query) showSetup(fromQuery(query, snapshot(tab), tab.source));
}

/** Write the open tab's address, if it's changed, without going anywhere, and keep its draft. */
export function syncAddress(): void {
  if (location.hash.startsWith("#/v/") || location.hash === "") {
    keepDraft();
    const address = tabAddress();
    if (address !== location.hash) history.replaceState(null, "", address);
  }
}
