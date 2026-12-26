/* blueprint-table (state)
   For: the Blueprint's table: its columns, how they're ordered, hidden, sorted, filtered and grouped, and its rows.
   Remember: this device keeps the layout, but not the filters. A saved view (state/blueprint-views) keeps both. */
import { shortDate } from "./dates";
import { filesFor } from "./files";
import { ui } from "./store";
import { type Column, compare, filterBy, hideIn, inOrder, keptLook, moveIn, type TableLook, type TableModel } from "./table";
import { type ColumnType, type Filter, passes } from "./table-filters";
import { renameColumn } from "./table-fields";
import { allFields, type FieldDef, NOTES } from "./thing-fields";
import { isPlace, kindOf, register, tasksAt, THING_KINDS, THING_STATUS, thingById, thingPath } from "./things";
import type { Dict, Thing } from "./types";

export type { Column, TableLook } from "./table";

/* ----- columns ----- */
const FIRST: Column[] = [
  { key: "name", label: "Name", type: "text", fixed: true }, { key: "kind", label: "Kind", type: "choice", choices: Object.values(THING_KINDS).map((k) => k.name) },
  { key: "where", label: "In", type: "text" }, { key: "status", label: "Status", type: "choice", choices: Object.values(THING_STATUS) },
  { key: "open", label: "Open tasks", type: "number" }, { key: "files", label: "Files", type: "number" },
];
/** The details, in the table's order. Their names and types come from state/thing-fields. */
const DETAILS = ["width", "depth", "height", "supplier", "cost", "purchase_date", "warranty_expiry", "serial", "entity_id", "botanical_name", "placement", "link",
  "notes", "estimated_cost", "plant_type", "sun", "plant_height", "plant_width", "spacing", "growth_speed", "pruning", "fertiliser", "native", "growth_habit",
  "root_style", "leaf_colour", "flower_colour", "flower_type", "flower_season", "berry_colour", "berry_season", "tolerances", "size_notes", "care_guide"];
const SHORTER: Dict<string> = { serial: "Serial", entity_id: "HA entity", plant_type: "Plant type" };  // where the usual name is too long, or unclear in a table
const SHOWN_AT_FIRST = ["width", "depth", "height", "supplier", "cost", "purchase_date", "warranty_expiry", "notes"];
const HIDDEN = ["files", ...DETAILS.filter((key) => !SHOWN_AT_FIRST.includes(key))];

function detail(key: string, fields: FieldDef[]): Column {
  const f = key === "notes" ? NOTES : fields.find((x) => x.key === key)!;
  return { key, label: SHORTER[key] ?? f.name, type: (f.type ?? "text") as ColumnType };
}
export function tableColumns(): Column[] {
  const { labels, fields } = register(), known = allFields();
  const all: Column[] = [
    ...[...FIRST, ...DETAILS.map((key) => detail(key, known))].map((c) => ({ ...c, builtIn: c.label, label: labels[c.key] || c.label })),
    ...fields.map((f) => ({ key: f.key, label: f.label, type: (f.type === "select" ? "choice" : f.type) as ColumnType, own: true, fieldType: f.type, choices: f.choices ?? [] })),
  ];
  return inOrder(all, { ...tableLook(), labels: {} });  // its names are shared, in register().labels
}

/* ----- how it's laid out ----- */
/** How the Blueprint's table starts, and how a view with nothing saved shows. */
export const THINGS_LOOK: Omit<TableLook, "filters"> = { order: [], hidden: HIDDEN, sort: { key: "where", dir: 1 }, group: "room" };
const kept = keptLook("bpTable", "sw-bp-table", THINGS_LOOK);
export const tableLook = kept.look;
export const setTableLook = kept.setLook;

/** The Blueprint's table, for the parts every table shares. Its column names are shared with everyone; fields of your own can be added. */
export const blueprintTable: TableModel = {
  name: "blueprint", columns: tableColumns, look: tableLook, setLook: setTableLook, grouped: () => groupedBy(),
  groupable: (c) => c.key !== "name" && c.key !== "notes", rename: (c, name) => renameColumn(c, name), ownFields: true,
};
export const setFilter = (key: string, filter: Filter | null) => filterBy(blueprintTable, key, filter);
export const hideColumn = (key: string, hide: boolean) => hideIn(blueprintTable, key, hide);
export const moveColumn = (key: string, before: string) => moveIn(blueprintTable, key, before);

/* ----- rows ----- */
export function valueOf(t: Thing, key: string): unknown {
  switch (key) {
    case "name": return t.name;
    case "kind": return kindOf(t).name;
    case "status": return THING_STATUS[t.status] ?? t.status;
    case "where": return t.parent_id ? thingPath(t.parent_id).slice(-2).join(" › ") : "";
    case "open": return tasksAt(t.id, true).filter((i) => i.status === "open").length;
    case "files": return filesFor(`thing:${t.id}`).length;
    default: return t.details?.[key] ?? "";
  }
}
/** The things to show, in order. Those with nothing in the sorted column come last. */
export function tableRows(): Thing[] {
  const { filters, sort } = tableLook(), columns = tableColumns(), q = String(ui.bpFilter ?? "").trim().toLowerCase();
  const asked = Object.entries(filters).map(([key, f]) => ({ f, column: columns.find((c) => c.key === key) })).filter((x) => x.column);
  const by = columns.find((c) => c.key === sort.key) ?? columns[0];
  return register().things
    .filter((t) => ui.bpWish || filters.status || t.status !== "wishlist")
    .filter((t) => !q || [t.name, ...Object.values(t.details ?? {})].some((v) => v && String(v).toLowerCase().includes(q)))
    .filter((t) => asked.every(({ f, column }) => passes(valueOf(t, column!.key), column!.type, f)))
    .map((t) => ({ t, value: valueOf(t, by.key) }))
    .sort((a, b) => Number(a.value === "") - Number(b.value === "") || (a.value === "" ? 0 : compare(a.value, b.value, by.type) * sort.dir) || a.t.name.localeCompare(b.t.name))
    .map(({ t }) => t);
}

/** What it's grouped by: "none", "room", or "col:" and a column. */
export function groupedBy(): string {
  const { group } = tableLook();
  return group === "kind" || group === "status" ? `col:${group}` : group;  // as they were once saved
}
function roomName(t: Thing): string {
  for (let up = thingById(t.parent_id), n = 0; up && n < 20; up = thingById(up.parent_id), n++) {
    if (isPlace(up.kind) && up.kind !== "zone") return thingPath(up.id).slice(-2).join(" › ");
  }
  return "Top level";
}
export function tableGroups(rows: Thing[]): { name: string; things: Thing[] }[] {
  const by = groupedBy(), column = tableColumns().find((c) => `col:${c.key}` === by);
  const name = (t: Thing) => {
    if (!column) return by === "room" ? roomName(t) : "";
    const value = valueOf(t, column.key);
    return value === "" ? `No ${column.label.toLowerCase()}` : column.type === "date" ? shortDate(String(value)) : String(value);
  };
  const groups = new Map<string, Thing[]>();
  for (const t of rows) groups.set(name(t), [...(groups.get(name(t)) ?? []), t]);
  return [...groups].map(([group, things]) => ({ name: group, things }));
}
