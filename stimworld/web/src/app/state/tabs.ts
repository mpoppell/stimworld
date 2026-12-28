/* tabs (state)
   For: the tab row's views: which tabs this account has, the one open, its changes not saved yet (its draft), and saving, renaming, ordering and deleting them.
   Remember: a tab's draft is kept on this device, so switching tabs or reloading loses nothing. A built-in tab is never deleted: Delete on it resets it. */
import { full } from "./access";
import { act } from "./api";
import { type BlueprintMode, blueprintMode, setBlueprintMode } from "./blueprint";
import { setTableLook, tableLook, THINGS_LOOK } from "./blueprint-table";
import { saved } from "./saved";
import { changed, S, ui } from "./store";
import type { TableLook } from "./table";
import { TASK_LOOK, taskTable } from "./task-table";
import type { Dict } from "./types";

export type TabView = { id: string; name: string; type: string; source: "tasks" | "things"; setup: Dict<unknown>; built_in: boolean };
type Setup = Dict<unknown> & { search?: string; mode?: string; wish?: boolean; sub?: string; colour?: string; table?: Partial<TableLook> };

/** The kinds of view + makes, in the order it offers them. */
export const TYPES = [
  { type: "calendar", source: "tasks", label: "Calendar", icon: "calendar_month" },
  { type: "board", source: "tasks", label: "Board", icon: "view_kanban" },
  { type: "list", source: "tasks", label: "List", icon: "list" },
  { type: "table", source: "tasks", label: "Table", icon: "table" },
  { type: "inbox", source: "tasks", label: "Inbox", icon: "inbox" },
  { type: "tree", source: "things", label: "Tree", icon: "account_tree" },
  { type: "things-table", source: "things", label: "Table", icon: "table" },
  { type: "map", source: "things", label: "Map", icon: "map" },
] as const;
const ASSIGNED_TABS = ["calendar", "blueprint"];
const DRAFTS = "sw-tab-drafts";
/** The pages a tab shows, and so the pages with the tab row. */
export const TAB_PAGES = ["today", "week", "month", "streams", "list", "blueprint", "inbox"];
const CALENDAR: TabView = { id: "calendar", name: "Calendar", type: "calendar", source: "tasks", setup: { sub: "day" }, built_in: true };

const drafts = (): Dict<Setup> => {
  if (!ui.tabDrafts) {
    try { ui.tabDrafts = JSON.parse(saved.get(DRAFTS, "{}")); } catch { ui.tabDrafts = {}; }
  }
  return ui.tabDrafts;
};
const bases = (): Dict<string> => (ui.tabBase ??= {});
const text = (setup: unknown) => JSON.stringify(setup);

/** The tabs this account has, in their order. */
export function tabs(): TabView[] {
  const all = (S?.views ?? []) as TabView[];
  return full() ? all : all.filter((t) => ASSIGNED_TABS.includes(t.id));
}
export const tabById = (id: string | null | undefined) => tabs().find((t) => t.id === id);
/** The tab that's open: the calendar when the one asked for isn't there. */
export const currentTab = (): TabView => tabById(ui.tab) ?? tabById("calendar") ?? tabs()[0] ?? CALENDAR;

/** What `tab` shows now, as its setup. */
export function snapshot(tab: TabView): Setup {
  if (tab.source === "things") {
    const { order, hidden, sort, group, filters } = tableLook();
    return { mode: blueprintMode(), wish: Boolean(ui.bpWish), search: ui.bpFilter ?? "", table: { order, hidden, sort, group, filters } };
  }
  const { order, hidden, sort, group, filters, labels = {} } = taskTable.look();
  const tasks = { search: ui.search ?? "", table: { order, hidden, sort, group, filters, labels } };
  if (tab.type === "board") return { by: ui.boardBy ?? "stream", chips: ui.boardChips ?? [], ...tasks };  // the Board's columns and chips
  return tab.type === "calendar" ? { sub: (tab.setup as Setup).sub ?? "day", colour: ui.monthColour ?? "stream", ...tasks } : tasks;  // Day or Week lives in the address
}

/** Show `setup` for a tab of `source`; anything it doesn't say is as the view starts. */
export function apply(source: string, setup: Setup): void {
  if (source === "things") {
    Object.assign(ui, { bpWish: Boolean(setup.wish), bpFilter: setup.search ?? "" });
    setTableLook({ ...THINGS_LOOK, filters: {}, ...setup.table });
    if (full()) setBlueprintMode((setup.mode ?? "tree") as BlueprintMode);
  } else {
    ui.search = setup.search ?? "";
    ui.monthColour = setup.colour ?? "stream";  // the Calendar's Month: colour by stream or Home/Work
    ui.boardBy = (setup.by as string) ?? "stream";  // the Board: columns by stream, importance or status
    ui.boardChips = Array.isArray(setup.chips) ? (setup.chips as string[]) : [];
    taskTable.setLook({ ...TASK_LOOK, filters: {}, ...setup.table });
  }
}

/** What `tab` shows as saved, with what it doesn't say filled in. */
export function savedSetup(tab: TabView): Setup {
  const base = bases()[tab.id];
  return base ? JSON.parse(base) : tab.setup as Setup;
}

/** Whether `id` has changes that aren't saved. */
export function tabDirty(id: string): boolean {
  const tab = tabById(id);
  if (!tab) return false;
  if (id !== ui.tab) return Boolean(drafts()[id]);
  return bases()[id] !== undefined && text(snapshot(tab)) !== bases()[id];
}

/** Keep the open tab's changes, if any, on this device, so a reload keeps them. Called after every change. */
export function keepDraft(): void {
  const tab = currentTab();
  if (showing || bases()[tab.id] === undefined) return;
  if (tabDirty(tab.id)) drafts()[tab.id] = snapshot(tab);
  else delete drafts()[tab.id];
  const now = text(drafts());
  if (now !== saved.get(DRAFTS, "{}")) saved.set(DRAFTS, now);
}

/** Open a tab: keep the one being left as a draft if it changed, then show the next as saved, with its draft over it. */
export function openTab(id: string): void {
  const leaving = tabById(ui.tab);
  if (leaving && leaving.id !== id) {
    if (tabDirty(leaving.id)) drafts()[leaving.id] = snapshot(leaving);
    else delete drafts()[leaving.id];
  }
  const tab = tabById(id) ?? currentTab();
  if (tab.id !== ui.tab || bases()[tab.id] === undefined) {
    ui.tab = tab.id;
    show(tab);
  }
  changed();
}

let showing = false;  // a tab half shown isn't a change to keep
function show(tab: TabView): void {
  const draft = drafts()[tab.id];
  showing = true;
  try {
    apply(tab.source, tab.setup as Setup);
    bases()[tab.id] = text(snapshot(tab));
    if (draft) apply(tab.source, draft);
  } finally { showing = false; }
}

/** Show `setup` over the open tab, as from an address. */
export function showSetup(setup: Setup): void {
  const tab = currentTab();
  apply(tab.source, setup);
  changed();
}

export async function saveTab(): Promise<void> {
  const tab = currentTab(), setup = snapshot(tab);
  await act("PATCH", `api/views/${tab.id}`, { setup }, `Saved ${tab.name}`);
  delete drafts()[tab.id];
  bases()[tab.id] = text(snapshot(tab));
  changed();
}

export function discardTab(): void {
  const tab = currentTab();
  delete drafts()[tab.id];
  show(tab);
  changed();
}

/** A built-in tab back to how it came. */
export async function resetTab(id: string): Promise<void> {
  delete drafts()[id];
  delete bases()[id];
  await act("DELETE", `api/views/${id}`, undefined, "Reset");
  if (id === ui.tab) show(currentTab());
  changed();
}

export async function newTab(type: string): Promise<TabView | undefined> {
  const made = await act("POST", "api/views", { type });
  return made?.view as TabView | undefined;
}

export const renameTab = (id: string, name: string) => act("PATCH", `api/views/${id}`, { name }, "Renamed");

export async function duplicateTab(id: string): Promise<TabView | undefined> {
  const tab = tabById(id);
  if (!tab) return undefined;
  const setup = id === ui.tab ? snapshot(tab) : drafts()[id] ?? tab.setup;
  const made = await act("POST", "api/views", { type: tab.type, name: `${tab.name} copy`, setup }, "Duplicated");
  return made?.view as TabView | undefined;
}

/** Delete a view you made, or reset a built-in. Deleting the open tab goes to the calendar. */
export async function deleteTab(id: string): Promise<void> {
  const tab = tabById(id);
  if (!tab) return;
  if (tab.built_in) return resetTab(id);
  delete drafts()[id];
  delete bases()[id];
  await act("DELETE", `api/views/${id}`, undefined, `Deleted ${tab.name}`);
  if (ui.tab === id) location.hash = "#/v/calendar";  // through the router, so the calendar's page shows too
}

/** Put tab `id` before `before` (or last, with ""). */
export function moveTab(id: string, before: string): Promise<unknown> {
  const ids = tabs().map((t) => t.id).filter((t) => t !== id);
  const at = before ? ids.indexOf(before) : -1;
  ids.splice(at < 0 ? ids.length : at, 0, id);
  return act("PUT", "api/views/order", { ids });
}
