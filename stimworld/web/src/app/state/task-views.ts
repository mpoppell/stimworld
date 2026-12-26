/* task-views (state)
   For: the Streams page's saved views: list or table, the search, and the whole table layout, filters included.
   Remember: Home / Work / Both isn't kept: it changes by itself with working hours, so a view shows its tasks within it. */
import { saved } from "./saved";
import { S, ui } from "./store";
import type { TableLook } from "./table";
import { taskTable } from "./task-table";
import { makeViews, type View } from "./views";

export const taskViews = makeViews({
  idKey: "taskViewId", route: "api/task-views",
  list: () => (S.task_views ?? []) as View[],
  now() {
    const { order, hidden, sort, group, filters, labels = {} } = taskTable.look();
    return { as: ui.streamsAs ?? "list", search: ui.search ?? "", table: { order, hidden, sort, group, filters, labels } };
  },
  apply(setup) {
    const { as = "list", search = "", table } = setup as { as?: string; search?: string; table?: TableLook };
    ui.streamsAs = as;
    saved.set("sw-streams-as", as);
    ui.search = search;
    if (table) taskTable.setLook(table);
  },
  note: (v) => (v.setup?.as === "table" ? "Table" : "List"),
  hint: "Set up your tasks the way you like (list or table, search, filters, sort, grouping, columns), then save it here.",
});
