/* tables (state)
   For: finding a table's model by its name, for the parts that are given only the name (the Fields window).
   Remember: a new table adds its model here. */
import { blueprintTable } from "./blueprint-table";
import { taskTable } from "./task-table";
import type { TableModel, TableName } from "./table";

const TABLES: Record<TableName, () => TableModel> = { blueprint: () => blueprintTable, tasks: () => taskTable };

export const tableModel = (name: TableName): TableModel => TABLES[name]();
