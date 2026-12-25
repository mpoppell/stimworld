/* BlueprintTable (organism)
   For: every place and thing as a table: sort, filter, group and move the columns, and change things in place.
   Remember: on a phone it's one row of tools and plain cells, each opening a card to change it. Which rows and columns there are is in state/blueprint-table, a cell is in ThingCell, and a column's menu in ColumnMenu. */
import { Fragment, type ReactNode, useCallback, useState } from "react";
import { Button } from "../atoms/Button";
import { Chip } from "../atoms/Chip";
import { SelectField } from "../atoms/SelectField";
import { ColumnHead } from "../molecules/ColumnHead";
import { blueprintTable, groupedBy, moveColumn, setFilter, setTableLook, tableColumns, tableGroups, tableLook, tableRows } from "../state/blueprint-table";
import { openDialog } from "../state/dialogs";
import { useIsPhone } from "../state/screen";
import { useStore } from "../state/store";
import { filterText } from "../state/table-filters";
import { register, thingOptions } from "../state/things";
import styles from "./BlueprintTable.module.css";
import { ColumnMenu } from "./ColumnMenu";
import { ThingCell } from "./ThingCell";

export type BlueprintTableProps = {
  /** Controls the page puts first in the table's row of tools: on a phone, the page's own, so there's one row. */
  lead?: ReactNode;
};

export function BlueprintTable({ lead }: BlueprintTableProps) {
  useStore();
  const phone = useIsPhone();  // a phone: one row of tools that scrolls sideways, plain cells, and a tap on a row opens it
  const [menu, setMenu] = useState<{ key: string; at: DOMRect } | null>(null);
  const close = useCallback(() => setMenu(null), []);
  const { filters, sort, hidden } = tableLook(), all = tableColumns(), by = groupedBy();
  const columns = all.filter((c) => c.fixed || !hidden.includes(c.key)), rows = tableRows(), places = thingOptions();
  const open = menu && all.find((c) => c.key === menu.key);
  return (
    <div className={styles.view}>
      <div className={`${styles.tools} ${phone ? styles.oneRow : ""}`} role="toolbar" aria-label="Table tools">
        {lead}
        <span className={styles.group}>
          <SelectField label="Group by" size="dense" value={by} onPick={(group) => setTableLook({ group })}
            options={[["room", "Room"], ["none", "Nothing"], ...all.filter((c) => c.key !== "name" && c.key !== "notes").map((c) => [`col:${c.key}`, c.label] as const)]} />
        </span>
        <Button kind="outlined" icon="table_rows" onClick={() => openDialog("table-fields", { table: "blueprint" })}>Fields</Button>
        {all.filter((c) => filters[c.key]).map((c) => (
          <Chip key={c.key} icon="close" title="Remove this filter" onClick={() => setFilter(c.key, null)}>{filterText(c.label, c.type, filters[c.key])}</Chip>
        ))}
        <small>{rows.length} of {register().things.length}</small>
      </div>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead><tr>
            {columns.map((c) => (
              <ColumnHead key={c.key} id={c.key} label={c.label} sorted={sort.key === c.key ? sort.dir : undefined} filtered={Boolean(filters[c.key])}
                onMenu={(at) => setMenu({ key: c.key, at })} onDropped={c.fixed ? undefined : (key) => moveColumn(key, c.key)} />
            ))}
          </tr></thead>
          <tbody>
            {tableGroups(rows).map((g) => (
              <Fragment key={g.name}>
                {by !== "none" && <tr className={styles.heading}><th colSpan={columns.length} scope="rowgroup"><span className={styles.label}>{g.name}<small> {g.things.length}</small></span></th></tr>}
                {g.things.map((t) => (
                  <tr key={t.id} className={`${t.status === "owned" ? "" : styles.quiet} ${phone ? styles.tap : ""}`}>
                    {columns.map((c) => <ThingCell key={c.key} thing={t} column={c} places={places} still={phone} />)}
                  </tr>
                ))}
              </Fragment>
            ))}
            {!rows.length && <tr><td colSpan={columns.length} className={styles.empty}>Nothing matches.</td></tr>}
          </tbody>
        </table>
      </div>
      {open && <ColumnMenu key={open.key} table={blueprintTable} column={open} at={menu.at} onClose={close} />}
    </div>
  );
}
