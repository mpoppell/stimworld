/* commands (state)
   For: what the search box over everything (Ctrl+K) can do besides finding a task.
   Remember: `also` holds other words people might type for it. */
import { act } from "./api";
import { openPlanner } from "./dialogs";
import { focusSearch } from "./quick";
import { S, ui } from "./store";
import { setTheme } from "./theme";
import { startTimer } from "./timer";

export type Command = { text: string; icon: string; also: string; run: () => void };

const go = (page: string) => () => { location.hash = `#/${page}`; };
const show = (context: string) => () => { act("POST", "api/context", { context }); };

export function findCommands(search: string): Command[] {
  const all: Command[] = [
    { text: "Plan today", icon: "schedule", also: "plan day meetings time", run: () => { go("today")(); openPlanner(); } },
    { text: "Go to Today", icon: "today", also: "today", run: go("today") },
    { text: "Go to Week", icon: "view_week", also: "week board", run: go("week") },
    { text: "Go to Streams", icon: "view_kanban", also: "streams board", run: go("streams") },
    { text: "Go to Wall", icon: "fullscreen", also: "wall display", run: go("display") },
    { text: "Go to Settings", icon: "settings", also: "settings", run: go("settings") },
    { text: "Show Home", icon: "home", also: "home context", run: show("home") },
    { text: "Show Work", icon: "work", also: "work context", run: show("work") },
    { text: "Show Both", icon: "join", also: "both context", run: show("both") },
    { text: "Back to auto Home or Work", icon: "autorenew", also: "auto context", run: show("auto") },
    S.timer.status === "idle" ? { text: "Start a pomodoro", icon: "play_arrow", also: "pomodoro focus timer start", run: () => startTimer("pomodoro") }
      : { text: "Stop the timer", icon: "stop", also: "stop timer pomodoro", run: () => act("POST", "api/timer/stop") },
    { text: "Dark or light", icon: "dark_mode", also: "theme dark light", run: () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark") },
    { text: "Search and filter the list", icon: "filter_list", also: "search filter sort order", run: () => { ui.filtersOpen = true; focusSearch(); } },
  ];
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  return all.filter((c) => words.every((word) => `${c.text} ${c.also}`.toLowerCase().includes(word)));
}
