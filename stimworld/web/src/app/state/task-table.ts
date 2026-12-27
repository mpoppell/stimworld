/* task-table (state)
   For: the table of tasks on the Streams page: its columns, a task's value in each, its rows and groups, and where a task dropped on a group goes.
   Remember: the shared parts (layout, filters, the column menu) are in state/table. A group's `zone` is a drop zone of state/drop; a group with none takes no drop. */
import { act } from "./api";
import { dayName, mondayOf, shortDate } from "./dates";
import { inContext, matchesSearch, streamById } from "./filters";
import { IMPORTANCE, label, SOURCE_NAMES } from "./names";
import { S } from "./store";
import { type Column, compare, inOrder, keptLook, renameHere, type TableLook, type TableModel } from "./table";
import { passes } from "./table-filters";
import { repeatText } from "./repeat";
import { ownColumn } from "./table-fields";
import type { Item } from "./types";

const STATUS = { open: "Open", done: "Done", archived: "Archived" } as const;
const ALL: Column[] = [
  { key: "title", label: "Task", type: "text", fixed: true }, { key: "streams", label: "Stream", type: "text" },
  { key: "planned", label: "Planned", type: "date" }, { key: "due", label: "Due", type: "date" },
  { key: "importance", label: "Importance", type: "choice", choices: IMPORTANCE.map(([, text]) => text) },
  { key: "estimate", label: "Estimate", type: "number" },
  { key: "repeat", label: "Repeat", type: "text" },
  { key: "from", label: "From", type: "choice", choices: ["Stimworld", ...Object.values(SOURCE_NAMES), "Home Assistant"] },
  { key: "context", label: "Home/Work", type: "choice", choices: ["Home", "Work"] },
  { key: "in_progress", label: "In progress", type: "choice", choices: ["Yes"] }, { key: "waiting", label: "Waiting", type: "choice", choices: ["Yes"] },
  { key: "score", label: "Priority score", type: "number" }, { key: "time", label: "Time logged", type: "number" },
  { key: "connections", label: "Connections", type: "number" }, { key: "updated", label: "Updated", type: "date" },
  { key: "status", label: "Status", type: "choice", choices: Object.values(STATUS) },
].map((c) => ({ ...c, builtIn: c.label }) as Column);
const HIDDEN = ["repeat", "context", "in_progress", "waiting", "score", "time", "connections", "updated", "status"];

/** How the tasks table starts, and how a view with nothing saved shows. */
export const TASK_LOOK: Omit<TableLook, "filters"> = { order: [], hidden: HIDDEN, sort: { key: "order", dir: 1 }, group: "col:streams", labels: {} };
const kept = keptLook("taskTable", "sw-task-table", TASK_LOOK);

export function taskColumns(): Column[] { return inOrder([...ALL, ...(S?.task_fields ?? []).map(ownColumn)], kept.look()); }

/** The tasks' table, for the parts every table shares. Built-in column names are kept on this device; fields of your own are shared. */
export const taskTable: TableModel = {
  name: "tasks", columns: taskColumns, look: kept.look, setLook: kept.setLook, grouped: () => kept.look().group,
  groupable: (c) => !c.fixed, ownFields: "api/task-fields",
  rename: (c, name) => (c.own ? name.trim() && name.trim() !== c.label && act("PATCH", `api/task-fields/${c.key}`, { label: name.trim() }, `Renamed to ${name.trim()}`) : renameHere(taskTable, c, name)),
};

/** Where a task came from, by name. */
function fromOf(i: Item): string {
  if (SOURCE_NAMES[i.source]) return SOURCE_NAMES[i.source];
  if (i.source === "ha_todo") return i.link_app || "Home Assistant";
  return "Stimworld";
}

export function taskValue(i: Item, key: string): unknown {
  switch (key) {
    case "title": return i.title;
    case "planned": return i.planned_day ?? i.planned_week ?? "";
    case "due": return (i.due ?? "").slice(0, 10);
    case "importance": return IMPORTANCE.find(([v]) => v === i.importance)?.[1] ?? i.importance;
    case "estimate": return i.estimate ?? i.source_estimate ?? "";
    case "from": return fromOf(i);
    case "repeat": return repeatText(i.repeat);
    case "streams": return streamById(i.primary_stream_id)?.name ?? "";  // its main stream: the one a drag or the card moves
    case "context": return i.contexts.map(label).join(", ");
    case "in_progress": return i.in_progress ? "Yes" : "";
    case "waiting": return i.waiting ? "Yes" : "";
    case "score": return i.source_score ?? "";
    case "time": return i.seconds ? Math.round(i.seconds / 60) : "";
    case "connections": return i.connections?.length || "";
    case "updated": return (i.source_updated_at || i.updated_at || "").slice(0, 10);
    case "status": return STATUS[i.status] ?? i.status;
    default: return i.fields?.[key] ?? "";  // a field of your own
  }
}

/** The tasks to show, in order: open ones, unless a filter on Status asks for others. Those with nothing in the sorted column come last. */
export function taskRows(): Item[] {
  const { filters, sort } = kept.look(), columns = taskColumns();
  const asked = Object.entries(filters).map(([key, f]) => ({ f, column: columns.find((c) => c.key === key) })).filter((x) => x.column);
  const by = columns.find((c) => c.key === sort.key);
  const rows = S.items
    .filter((i) => inContext(i) && matchesSearch(i) && (filters.status || i.status === "open"))
    .filter((i) => asked.every(({ f, column }) => passes(taskValue(i, column!.key), column!.type, f)));
  if (!by) return rows;  // your own order
  return rows.map((i, n) => ({ i, n, value: taskValue(i, by.key) }))
    .sort((a, b) => Number(a.value === "") - Number(b.value === "") || (a.value === "" ? 0 : compare(a.value, b.value, by.type) * sort.dir) || a.n - b.n)
    .map(({ i }) => i);
}

/** Where a task goes when dropped on its group, as a drop zone (state/drop), or undefined when that can't be changed by a drop. */
export function dropZoneOf(group: string, i: Item): string | undefined {
  if (group === "col:streams") return `stream:${i.primary_stream_id}`;
  if (group === "col:importance") return `importance:${i.importance}`;
  if (group === "col:planned") return i.planned_day ? `day:${i.planned_day}` : i.planned_week ? `week:${i.planned_week}` : "unplanned";
  return undefined;
}

function groupName(group: string, i: Item): string {
  if (group === "col:streams") return streamById(i.primary_stream_id)?.name ?? "No stream";
  if (group === "col:planned") {
    if (i.planned_day) return dayName(i.planned_day);
    return i.planned_week ? `Week of ${shortDate(mondayOf(i.planned_week))}` : "Not planned";
  }
  const column = taskColumns().find((c) => `col:${c.key}` === group);
  if (!column) return "";
  const value = taskValue(i, column.key);
  return value === "" ? `No ${column.label.toLowerCase()}` : column.type === "date" ? shortDate(String(value)) : String(value);
}

export type TaskGroup = { name: string; zone?: string; tasks: Item[] };
export function taskGroups(rows: Item[]): TaskGroup[] {
  const group = kept.look().group;
  if (group === "none") return [{ name: "", tasks: rows }];
  const groups = new Map<string, TaskGroup>();
  for (const i of rows) {
    const name = groupName(group, i), had = groups.get(name);
    if (had) had.tasks.push(i);
    else groups.set(name, { name, zone: dropZoneOf(group, i), tasks: [i] });
  }
  return [...groups.values()];
}
