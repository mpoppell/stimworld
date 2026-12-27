/* table (state)
   For: what every table shares: its columns, how it's laid out (order, hidden, sort, group, filters), and changing that layout.
   Remember: each table is a TableModel (state/tables names them): the Blueprint's in blueprint-table, the tasks' in task-table. This device keeps a layout, but not its filters. */
import { saved } from "./saved";
import { changed, ui } from "./store";
import type { ColumnType, Filter } from "./table-filters";
import type { Dict } from "./types";

export type Column = {
  key: string;
  label: string;
  type: ColumnType;
  /** Its first name, when it came with Stimworld. */
  builtIn?: string;
  /** Always first, and can't be hidden. */
  fixed?: boolean;
  /** A field someone added, and the type they gave it. */
  own?: boolean; fieldType?: string;
  choices?: string[];
};
export type TableLook = {
  order: string[]; hidden: string[]; sort: { key: string; dir: 1 | -1 }; group: string; filters: Dict<Filter>;
  /** Columns renamed on this device, for a table whose names aren't shared. */
  labels?: Dict<string>;
};
export type TableName = "blueprint" | "tasks";

export type TableModel = {
  name: TableName;
  columns(): Column[];
  look(): TableLook;
  setLook(look: Partial<TableLook>): void;
  /** What it's grouped by: "none", "col:" and a column's key, or a table's own grouping. */
  grouped(): string;
  /** Whether "Group by this" is offered for a column. */
  groupable(c: Column): boolean;
  /** Give a column a new name, or its first name back with "". */
  rename(c: Column, name: string): unknown;
  /** Where its fields of your own are kept on the server, when it can have them. */
  ownFields: string | null;
};

/** A layout kept in `ui[key]` and on this device under `savedAs`. */
export function keptLook(key: "bpTable" | "taskTable", savedAs: string, start: Omit<TableLook, "filters">) {
  const look = (): TableLook => {
    if (!ui[key]) {
      let kept = {};
      try { kept = JSON.parse(saved.get(savedAs, "{}")); } catch { /* start afresh */ }
      ui[key] = { ...start, ...kept, filters: {} };
    }
    return ui[key]!;
  };
  const setLook = (change: Partial<TableLook>) => {
    ui[key] = { ...look(), ...change };
    saved.set(savedAs, JSON.stringify({ ...ui[key], filters: undefined }));
    changed();
  };
  return { look, setLook };
}

/** Put columns in the layout's order, the fixed one first and new ones last; and the names given on this device. */
export function inOrder(all: Column[], look: TableLook): Column[] {
  const { order, labels = {} } = look;
  const place = (c: Column, n: number) => (c.fixed ? -1 : order.includes(c.key) ? order.indexOf(c.key) : 1000 + n);
  return all.map((c, n) => ({ c: labels[c.key] ? { ...c, label: labels[c.key] } : c, at: place(c, n) })).sort((a, b) => a.at - b.at).map(({ c }) => c);
}

export function filterBy(t: TableModel, key: string, filter: Filter | null): void {
  const { [key]: _old, ...others } = t.look().filters;
  t.setLook({ filters: filter ? { ...others, [key]: filter } : others });
}
export function hideIn(t: TableModel, key: string, hide: boolean): void {
  const others = t.look().hidden.filter((k) => k !== key);
  t.setLook({ hidden: hide ? [...others, key] : others });
}
/** Put a column just before another. */
export function moveIn(t: TableModel, key: string, before: string): void {
  const order = t.columns().filter((c) => !c.fixed && c.key !== key).map((c) => c.key);
  order.splice(order.indexOf(before), 0, key);
  t.setLook({ order });
}
/** Name a column on this device only. */
export function renameHere(t: TableModel, c: Column, name: string): void {
  const { [c.key]: _old, ...others } = t.look().labels ?? {};
  t.setLook({ labels: name.trim() && name.trim() !== c.builtIn ? { ...others, [c.key]: name.trim() } : others });
}

export function compare(x: unknown, y: unknown, type: ColumnType): number {
  const a = Number(x), b = Number(y);
  if (type === "number" || !(Number.isNaN(a) || Number.isNaN(b))) return a - b;
  return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" });
}
