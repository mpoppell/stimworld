/* blueprint-views (state)
   For: saved views: a named way of looking at the Blueprint, kept in Stimworld for every device.
   Remember: a view counts as changed when what's on screen no longer matches it, so the order things are put in lookNow() matters. */
import { act } from "./api";
import { type BlueprintMode, blueprintMode, setBlueprintMode } from "./blueprint";
import { setTableLook, tableLook, type TableLook } from "./blueprint-table";
import { changed, ui } from "./store";
import { register } from "./things";

type Look = { mode: BlueprintMode; wish: boolean; search: string; table: TableLook };
export type View = { id: number; name: string; setup?: Partial<Look> };

function lookNow(): Look {
  const { order, hidden, sort, group, filters } = tableLook();
  return { mode: blueprintMode(), wish: Boolean(ui.bpWish), search: ui.bpFilter ?? "", table: { order, hidden, sort, group, filters } };
}
export const savedViews = () => register().views as View[];
export const currentView = () => savedViews().find((v) => v.id === ui.bpViewId);
export const viewChanged = (view: View) => JSON.stringify(view.setup ?? {}) !== JSON.stringify(lookNow());

export function showView(view: View): void {
  const { mode = "tree", wish = false, search = "", table } = view.setup ?? {};
  Object.assign(ui, { bpViewId: view.id, bpWish: wish, bpFilter: search });
  if (table) setTableLook(table);
  setBlueprintMode(mode);
}
export function leaveView(): void { ui.bpViewId = null; changed(); }
export async function saveView(name: string): Promise<void> {
  const made = await act("POST", "api/register/views", { name, setup: lookNow() }, `Saved ${name}`);
  if (made?.view) { ui.bpViewId = made.view.id; changed(); }
}
export const updateView = (view: View) => act("PATCH", `api/register/views/${view.id}`, { setup: lookNow() }, `Updated ${view.name}`);
export function renameView(view: View): void {
  const name = prompt("New name for this view", view.name)?.trim();
  if (name) act("PATCH", `api/register/views/${view.id}`, { name }, "Renamed");
}
export function deleteView(view: View): void {
  if (!confirm(`Delete the view ${view.name}?`)) return;
  if (ui.bpViewId === view.id) ui.bpViewId = null;
  act("DELETE", `api/register/views/${view.id}`, undefined, `Deleted ${view.name}`);
}
