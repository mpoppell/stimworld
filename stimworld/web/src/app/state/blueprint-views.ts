/* blueprint-views (state)
   For: the Blueprint's saved views: tree, table or map, the wish list, its search and the table's layout.
   Remember: the steps every page's views share are in state/views. */
import { type BlueprintMode, blueprintMode, setBlueprintMode } from "./blueprint";
import { setTableLook, tableLook, type TableLook } from "./blueprint-table";
import { ui } from "./store";
import { register } from "./things";
import { makeViews, type View } from "./views";

const MODES = { tree: "Tree", table: "Table", map: "Map" };

export const blueprintViews = makeViews({
  idKey: "bpViewId", route: "api/register/views",
  list: () => register().views as View[],
  now() {
    const { order, hidden, sort, group, filters } = tableLook();
    return { mode: blueprintMode(), wish: Boolean(ui.bpWish), search: ui.bpFilter ?? "", table: { order, hidden, sort, group, filters } };
  },
  apply(setup) {
    const { mode = "tree", wish = false, search = "", table } = setup as { mode?: BlueprintMode; wish?: boolean; search?: string; table?: TableLook };
    Object.assign(ui, { bpWish: wish, bpFilter: search });
    if (table) setTableLook(table);
    setBlueprintMode(mode);
  },
  note: (v) => MODES[(v.setup?.mode as BlueprintMode) ?? "tree"],
  hint: "Set up the Blueprint the way you like (tree, table or map, filters, sort, grouping, columns), then save it here.",
});
