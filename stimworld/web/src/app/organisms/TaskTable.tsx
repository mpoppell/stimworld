/* TaskTable (organism)
   For: every open task as a table on the Streams page: sort, filter, group and move the columns, change tasks in place, and drag a task to another group to change that field, and tick rows to change them together.
   Remember: the rows, columns and groups are in state/task-table, a cell is TaskCell, and the column menu and Fields are shared with the Blueprint's table.
   On a phone it's one row of tools and plain cells, each opening a card; dragging is for a mouse. */
import { type DragEvent, type ReactNode, useCallback, useRef, useState } from "react";
import { Button } from "../atoms/Button";
import { Chip } from "../atoms/Chip";
import { SelectField } from "../atoms/SelectField";
import { ColumnHead } from "../molecules/ColumnHead";
import { openDialog } from "../state/dialogs";
import { dropInto, dropMany } from "../state/drop";
import { isPicked, pick, pickAll, picked } from "../state/selection";
import { useIsPhone } from "../state/screen";
import { S, useStore } from "../state/store";
import { filterBy, moveIn } from "../state/table";
import { filterText } from "../state/table-filters";
import { dropZoneOf, taskGroups, taskRows, taskTable } from "../state/task-table";
import { ColumnMenu } from "./ColumnMenu";
import { TaskCell } from "./TaskCell";
import styles from "./TaskTable.module.css";

export type TaskTableProps = {
  /** Controls the page puts first in the table's row of tools: on a phone, the page's own, so there's one row. */
  lead?: ReactNode;
};

const GROUPS = [["col:streams", "Stream"], ["col:planned", "Planned"], ["col:importance", "Importance"], ["col:context", "Home/Work"],
  ["col:from", "From"], ["col:due", "Due"], ["none", "Nothing"]] as const;

export function TaskTable({ lead }: TaskTableProps) {
  useStore();
  const phone = useIsPhone();
  const [menu, setMenu] = useState<{ key: string; at: DOMRect } | null>(null);
  const [held, setHeld] = useState<number | null>(null), [over, setOver] = useState<string | null>(null);
  const holding = useRef<number | null>(null);  // the same as `held`, but there at once: a quick drag drops before a redraw
  const hold = (id: number | null) => { holding.current = id; setHeld(id); };
  const close = useCallback(() => setMenu(null), []);
  const { filters, sort, hidden, group } = taskTable.look(), all = taskTable.columns();
  const columns = all.filter((c) => c.fixed || !hidden.includes(c.key)), rows = taskRows(), open = menu && all.find((c) => c.key === menu.key);
  const total = S.items.filter((i) => i.status === "open").length;
  const other = all.find((c) => `col:${c.key}` === group && !GROUPS.some(([g]) => g === group));  // from a column's "Group by this"
  const grouping = other ? [...GROUPS, [group, other.label] as const] : GROUPS;
  const takes = (zone?: string) => (e: DragEvent) => {
    if (holding.current === null || !zone) return;
    e.preventDefault();
    setOver(zone);
  };
  const dropped = (zone?: string) => (e: DragEvent) => {
    const item = S.items.find((i) => i.id === holding.current);
    hold(null); setOver(null);
    if (!item || !zone) return;
    e.preventDefault();
    const from = dropZoneOf(group, item);
    const many = isPicked(item.id) && picked().length > 1 ? S.items.filter((i) => isPicked(i.id)) : null;  // picked rows go together
    if (many) void dropMany(many, { from, to: zone, after: null, before: null });
    else if (from !== zone) void dropInto(item, { from, to: zone, after: null, before: null });
  };
  return (
    <div className={styles.view}>
      <div className={`${styles.tools} ${phone ? styles.oneRow : ""}`} role="toolbar" aria-label="Table tools">
        {lead}
        <span className={styles.group}>
          <SelectField label="Group by" size="dense" value={group} onPick={(g) => taskTable.setLook({ group: g })} options={grouping} />
        </span>
        <Button kind="outlined" icon="table_rows" onClick={() => openDialog("table-fields", { table: "tasks" })}>Fields</Button>
        {all.filter((c) => filters[c.key]).map((c) => (
          <Chip key={c.key} icon="close" title="Remove this filter" onClick={() => filterBy(taskTable, c.key, null)}>{filterText(c.label, c.type, filters[c.key])}</Chip>
        ))}
        <small>{rows.length} of {total} open</small>
      </div>
      <div className={styles.scroll}>
        <table className={styles.table} aria-label="Tasks">
          <thead><tr>
            <th className={styles.tick}>
              <input type="checkbox" aria-label="Pick every task shown" checked={rows.length > 0 && rows.every((i) => isPicked(i.id))} onChange={() => pickAll(rows.map((i) => i.id))} />
            </th>
            {columns.map((c) => (
              <ColumnHead key={c.key} id={c.key} label={c.label} sorted={sort.key === c.key ? sort.dir : undefined} filtered={Boolean(filters[c.key])}
                onMenu={(at) => setMenu({ key: c.key, at })} onDropped={c.fixed ? undefined : (key) => moveIn(taskTable, key, c.key)} />
            ))}
          </tr></thead>
          {taskGroups(rows).map((g) => (
            <tbody key={g.name} className={over && over === g.zone ? styles.drop : undefined}
              onDragOver={takes(g.zone)} onDragLeave={() => setOver(null)} onDrop={dropped(g.zone)}>
              {group !== "none" && <tr className={styles.heading}><th colSpan={columns.length + 1} scope="rowgroup"><span className={styles.label}>{g.name}<small> {g.tasks.length}</small></span></th></tr>}
              {g.tasks.map((i) => (
                <tr key={i.id} className={`${i.status === "open" ? "" : styles.quiet} ${held === i.id ? styles.dragging : ""} ${isPicked(i.id) ? styles.picked : ""}`} draggable={!phone && Boolean(g.zone)}
                    onDragStart={(e) => { hold(i.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(i.id)); }}
                    onDragEnd={() => { hold(null); setOver(null); }}>
                  <td className={styles.tick}>
                    <input type="checkbox" aria-label={`Pick ${i.title}`} checked={isPicked(i.id)}
                      onClick={(e) => pick(i.id, { shift: e.shiftKey }, rows.map((r) => r.id))} onChange={() => undefined} />
                  </td>
                  {columns.map((c) => <TaskCell key={c.key} item={i} column={c} still={phone} />)}
                </tr>
              ))}
            </tbody>
          ))}
          {!rows.length && <tbody><tr><td colSpan={columns.length + 1} className={styles.empty}>Nothing matches.</td></tr></tbody>}
        </table>
      </div>
      {open && <ColumnMenu key={open.key} table={taskTable} column={open} at={menu.at} onClose={close} />}
    </div>
  );
}
