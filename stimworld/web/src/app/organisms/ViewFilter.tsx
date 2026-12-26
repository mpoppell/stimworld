/* ViewFilter (organism)
   For: filtering the tasks of a Calendar, Board or List view: a Filter button that lists the task columns, and a chip for each filter on.
   Remember: the filters are the view's table filters (state/task-table), so the Table view of the same setup shows the same tasks. Picking a column opens the same ColumnMenu the table uses. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { Chip } from "../atoms/Chip";
import { Popover } from "../molecules/Popover";
import { PopoverPart } from "../molecules/PopoverPart";
import { useStore } from "../state/store";
import { filterBy } from "../state/table";
import { filterText } from "../state/table-filters";
import { taskTable } from "../state/task-table";
import { ColumnMenu } from "./ColumnMenu";
import styles from "./ViewFilter.module.css";

type Open = { at: DOMRect; key?: string } | null;

export function ViewFilter() {
  useStore();
  const [open, setOpen] = useState<Open>(null);
  const columns = taskTable.columns(), { filters } = taskTable.look();
  const on = columns.filter((c) => filters[c.key]), column = open?.key ? columns.find((c) => c.key === open.key) : undefined;
  const close = () => setOpen(null);
  return (
    <div className={styles.filter}>
      <Button kind="text" size="small" icon="filter_list" onClick={(e) => setOpen({ at: e.currentTarget.getBoundingClientRect() })}>Filter</Button>
      {on.map((c) => (
        <Chip key={c.key} icon="close" title="Remove this filter" onClick={() => filterBy(taskTable, c.key, null)}>{filterText(c.label, c.type, filters[c.key])}</Chip>
      ))}
      {open && !column && (
        <Popover label="Filter by" at={open.at} onClose={close}>
          <PopoverPart title="Filter by">
            <div className={styles.columns}>
              {columns.map((c) => <Button key={c.key} kind="text" size="small" onClick={() => setOpen({ ...open, key: c.key })}>{c.label}</Button>)}
            </div>
          </PopoverPart>
        </Popover>
      )}
      {open && column && <ColumnMenu key={column.key} table={taskTable} column={column} at={open.at} onClose={close} />}
    </div>
  );
}
