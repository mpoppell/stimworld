/* ColumnMenu (organism)
   For: what can be done with a column of a table (the Blueprint's, or the tasks'): rename, sort, filter, group by and hide it, and change your own fields.
   Remember: a filter does nothing until Apply. Applying an empty one takes it off. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { CheckLine } from "../atoms/CheckLine";
import { Help } from "../atoms/Help";
import { SelectField } from "../atoms/SelectField";
import { TextField } from "../atoms/TextField";
import { ButtonRow } from "../molecules/ButtonRow";
import { Popover, type PopoverProps } from "../molecules/Popover";
import { PopoverPart } from "../molecules/PopoverPart";
import { useStore } from "../state/store";
import { type Column, filterBy, hideIn, type TableModel } from "../state/table";
import { changeField, FIELD_TYPES, removeField } from "../state/table-fields";
import { type ColumnType, filterWays, needsNothing } from "../state/table-filters";
import styles from "./ColumnMenu.module.css";

const TYPE_NAMES: Record<ColumnType, string> = { text: "Text", number: "Number", date: "Date", choice: "Choice", url: "Link", longtext: "Long text" };
const ORDERS: Partial<Record<ColumnType, [string, string]>> = { number: ["1 → 9", "9 → 1"], date: ["Oldest first", "Newest first"] };

export type ColumnMenuProps = { table: TableModel; column: Column } & Pick<PopoverProps, "at" | "onClose">;

export function ColumnMenu({ table, column: c, at, onClose }: ColumnMenuProps) {
  useStore();
  const setFilter = (key: string, f: Parameters<typeof filterBy>[2]) => filterBy(table, key, f);
  const now = table.look().filters[c.key], ways = filterWays(c.type);
  const [op, setOp] = useState(now?.op ?? ways[0][0]), [value, setValue] = useState(now?.value ?? ""), [values, setValues] = useState(now?.values ?? []);
  const [up, down] = ORDERS[c.type] ?? ["A → Z", "Z → A"], grouped = table.grouped() === `col:${c.key}`;
  const then = (run: () => unknown) => () => { onClose(); run(); };
  const apply = then(() => {
    if (needsNothing(op)) setFilter(c.key, { op });
    else if (c.type === "choice") setFilter(c.key, values.length ? { op, values } : null);
    else setFilter(c.key, value ? { op, value } : null);
  });
  const typed = c.type === "number" || op === "next" ? "number" : c.type === "date" ? "date" : "text";
  return (
    <Popover label={`${c.label} column`} at={at} onClose={onClose}>
      <PopoverPart>
        <TextField label="Column name" maxLength={60} value={c.label} onDone={(name) => table.rename(c, name)} />
        {c.builtIn && c.label !== c.builtIn && <ButtonRow><Button kind="text" icon="undo" onClick={then(() => table.rename(c, ""))}>Back to “{c.builtIn}”</Button></ButtonRow>}
        {c.own ? <SelectField label="Type" value={c.fieldType ?? "text"} options={FIELD_TYPES} onPick={(type) => changeField(table, c, { type }).then(onClose, () => {})} />
          : <Help small>{TYPE_NAMES[c.type]} · built in</Help>}
        {c.fieldType === "select" && (
          <TextField label="Choices, separated by commas" value={(c.choices ?? []).join(", ")} onDone={(choices) => changeField(table, c, { choices }, "Choices saved")} />
        )}
      </PopoverPart>
      <PopoverPart row>
        <Button kind="text" icon="arrow_upward" onClick={then(() => table.setLook({ sort: { key: c.key, dir: 1 } }))}>{up}</Button>
        <Button kind="text" icon="arrow_downward" onClick={then(() => table.setLook({ sort: { key: c.key, dir: -1 } }))}>{down}</Button>
      </PopoverPart>
      <PopoverPart>
        <SelectField label="Filter" value={op} options={ways} onPick={setOp} />
        {!needsNothing(op) && c.type === "choice" && (
          <div className={styles.choices}>
            {c.choices?.map((x) => <CheckLine key={x} text={x} checked={values.includes(x)} onChange={(on) => setValues(on ? [...values, x] : values.filter((v) => v !== x))} />)}
          </div>
        )}
        {!needsNothing(op) && c.type !== "choice" && (
          <TextField label={op === "next" ? "Days" : "Filter value"} type={typed} step={typed === "number" ? "any" : undefined} value={value} onText={setValue}
            onKeyDown={(e) => { if (e.key === "Enter") apply(); }} />
        )}
        <ButtonRow>
          <Button kind="tonal" icon="filter_list" onClick={apply}>Apply</Button>
          {now && <Button kind="text" onClick={then(() => setFilter(c.key, null))}>Clear</Button>}
        </ButtonRow>
      </PopoverPart>
      {!c.fixed && (
        <PopoverPart row>
          {table.groupable(c) && (
            <Button kind="text" icon="view_kanban" onClick={then(() => table.setLook({ group: grouped ? "none" : `col:${c.key}` }))}>{grouped ? "Stop grouping" : "Group by this"}</Button>
          )}
          <Button kind="text" icon="visibility" onClick={then(() => hideIn(table, c.key, true))}>Hide</Button>
          {c.own && <Button kind="danger" icon="delete" onClick={then(() => removeField(table, c))}>Delete field</Button>}
        </PopoverPart>
      )}
    </Popover>
  );
}
