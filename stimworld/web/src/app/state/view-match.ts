/* view-match (state)
   For: whether a task passes the open tab's filters, so Calendar, Board and List show what their view asks for, as Table does.
   Remember: a things tab (the Blueprint) filters things, not tasks, so every task passes there. */
import { passes } from "./table-filters";
import { currentTab } from "./tabs";
import { taskTable, taskValue } from "./task-table";
import type { Item } from "./types";

export function matchesView(item: Item): boolean {
  if (currentTab().source !== "tasks") return true;
  const { filters } = taskTable.look(), columns = taskTable.columns();
  return Object.entries(filters).every(([key, f]) => {
    const column = columns.find((c) => c.key === key);
    return !column || passes(taskValue(item, key), column.type, f);
  });
}
