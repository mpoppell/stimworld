/* names (state)
   For: the names of things you choose from: markers, filters, orders, importance, days and pages.
   Remember: the first word of each is what the server or the address uses, so changing it breaks saved choices. */
import type { Context, Dict } from "./types";

export type Choice = [value: string, text: string];

/** A task's markers: name, text and icon. */
export const MARKERS: [name: string, text: string, icon: string][] = [
  ["focus", "Focus", "target"], ["in_progress", "In progress", "autorenew"], ["waiting", "Waiting", "hourglass_top"],
  ["watching", "Watching", "visibility"], ["ongoing", "Ongoing", "history"],
];
export const FILTERS: Choice[] = [
  ["all", "All open"], ["today", "Today"], ["focus", "Focus"], ["in_progress", "In progress"],
  ["waiting", "Waiting"], ["watching", "Watching"], ["ongoing", "Ongoing"], ["done", "Completed"],
];
export const IMPORTANCE: Choice[] = [["critical", "Critical"], ["high", "High"], ["normal", "Normal"], ["low", "Low"]];
export const SORTS: Choice[] = [["mine", "My order"], ["score", "Priority"], ["updated", "Updated"], ["due", "Due"]];
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const TITLES: Dict<string> = { today: "Today", week: "Week", month: "Month", streams: "Streams", list: "List", inbox: "Inbox", blueprint: "Blueprint", health: "Health", settings: "Settings", display: "Wall" };
export const SOURCE_NAMES: Dict<string> = { gmail: "Gmail", outlook: "Outlook", asana: "Asana" };
/** How many tasks a stream shows before "Show all". */
export const STREAM_LIMIT = 12;

export const label = (context: string) => ({ home: "Home", work: "Work", both: "Both" } as Record<Context, string>)[context as Context] ?? context;
