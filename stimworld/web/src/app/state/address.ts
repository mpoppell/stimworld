/* address (state)
   For: turning a view's setup into a short query for its address, and a query back into a setup, so a view can be bookmarked.
   Remember: only what differs from the saved view goes in the address, and anything in a query that isn't real is ignored. */
import { blueprintTable } from "./blueprint-table";
import type { TableLook } from "./table";
import { filterWays, type Filter } from "./table-filters";
import { currentTab, savedSetup, snapshot, type TabView } from "./tabs";
import { taskTable } from "./task-table";
import { mondayOf, todayIso } from "./dates";
import { ui } from "./store";
import type { Dict } from "./types";

type Setup = Dict<unknown> & { search?: string; mode?: string; table?: Partial<TableLook> };
export type Source = "tasks" | "things";

const MODES = ["tree", "table", "map"];
const CHOOSE = ["any", "none"];
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function filterText(f: Filter): string {
  const values = f.values ? f.values.join(",") : f.value ?? "";
  return f.op === "any" ? values : `${f.op}:${values}`;
}

/** What `setup` changes from `saved`, as a query such as group=col%3Aplanned&q=tile. */
export function toQuery(setup: Setup, saved: Setup): string {
  const q = new URLSearchParams(), now = setup.table ?? {}, was = saved.table ?? {};
  if (setup.mode && setup.mode !== (saved.mode ?? "tree")) q.set("mode", setup.mode);
  if (now.group && now.group !== was.group) q.set("group", now.group);
  if (now.sort && !same(now.sort, was.sort)) q.set("sort", `${now.sort.key}:${now.sort.dir}`);
  if ((setup.search ?? "") !== (saved.search ?? "")) q.set("q", setup.search ?? "");
  const filters = { ...now.filters }, before = was.filters ?? {};
  for (const key of new Set([...Object.keys(filters), ...Object.keys(before)])) {
    if (!same(filters[key], before[key])) q.set(`f.${key}`, filters[key] ? filterText(filters[key]) : "");
  }
  return q.toString();
}

function readFilter(text: string, type: string): Filter | null {
  const at = text.indexOf(":"), named = at > 0 ? text.slice(0, at) : "";
  const ways = filterWays(type as never).map(([op]) => op);
  const op = named && ways.includes(named) ? named : at > 0 ? null : type === "choice" ? "any" : null;
  if (!op) return null;
  const rest = named ? text.slice(at + 1) : text;
  return CHOOSE.includes(op) ? { op, values: rest.split(",").filter(Boolean) } : rest ? { op, value: rest } : { op };
}

/** `saved` with what `query` changes, leaving out what isn't real. */
export function fromQuery(query: string, saved: Setup, source: Source): Setup {
  const q = new URLSearchParams(query.replace(/^\?/, ""));
  const columns = (source === "tasks" ? taskTable : blueprintTable).columns();
  const types = Object.fromEntries(columns.map((c) => [c.key, c.type]));
  const setup: Setup = { ...saved, table: { ...saved.table, filters: { ...saved.table?.filters } } };
  const table = setup.table!;
  const mode = q.get("mode");
  if (source === "things" && mode && MODES.includes(mode)) setup.mode = mode;
  const group = q.get("group");
  if (group && (group === "none" || (source === "things" && group === "room") || types[group.replace(/^col:/, "")] && group.startsWith("col:"))) table.group = group;
  const [key, dir] = (q.get("sort") ?? "").split(":");
  if ((types[key] || (source === "tasks" && key === "order")) && (dir === "1" || dir === "-1")) table.sort = { key, dir: Number(dir) as 1 | -1 };
  if (q.has("q")) setup.search = q.get("q")!.slice(0, 200);
  for (const [name, text] of q) {
    const column = name.startsWith("f.") ? name.slice(2) : "";
    if (!types[column]) continue;
    if (!text) { delete table.filters![column]; continue; }
    const f = readFilter(text, types[column]);
    if (f) table.filters![column] = f;
  }
  return same(setup, { ...saved, table: { ...saved.table, filters: { ...saved.table?.filters } } }) ? saved : setup;
}

/** A tab's address: #/v/ and its id, the calendar's day or week, and what's changed since it was saved. */
export function tabAddress(tab: TabView = currentTab()): string {
  let path = `#/v/${tab.id}`;
  if (tab.type === "calendar") {
    path += ui.view === "week" ? `/week/${ui.weekStart ?? mondayOf(todayIso())}` : ui.view === "month" ? `/month/${ui.month ?? todayIso().slice(0, 7)}` : `/day/${ui.day ?? todayIso()}`;
  }
  const query = tab.id === ui.tab ? toQuery(snapshot(tab), savedSetup(tab)) : "";
  return query ? `${path}?${query}` : path;
}
