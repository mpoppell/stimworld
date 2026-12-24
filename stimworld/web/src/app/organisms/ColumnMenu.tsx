/* ColumnMenu (organism)
   For: what can be done with a column of the Blueprint's table: rename, sort, filter, group by and hide it, and change your own fields.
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
import { type Column, groupedBy, hideColumn, setFilter, setTableLook, tableLook } from "../state/blueprint-table";
import { useStore } from "../state/store";
import { changeField, FIELD_TYPES, removeField, renameColumn } from "../state/table-fields";
import { type ColumnType, filterWays, needsNothing } from "../state/table-filters";
import styles from "./ColumnMenu.module.css";

const TYPE_NAMES: Record<ColumnType, string> = { text: "Text", number: "Number", date: "Date", choice: "Choice", url: "Link", longtext: "Long text" };
const ORDERS: Partial<Record<ColumnType, [string, string]>> = { number: ["1 → 9", "9 → 1"], date: ["Oldest first", "Newest first"] };

export function ColumnMenu({ column: c, at, onClose }: { column: Column } & Pick<PopoverProps, "at" | "onClose">) {
  useStore();
  const now = tableLook().filters[c.key], ways = filterWays(c.type);
  const [op, setOp] = useState(now?.op ?? ways[0][0]), [value, setValue] = useState(now?.value ?? ""), [values, setValues] = useState(now?.values ?? []);
  const [up, down] = ORDERS[c.type] ?? ["A → Z", "Z → A"], grouped = groupedBy() === `col:${c.key}`;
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
        <TextField label="Column name" maxLength={60} value={c.label} onDone={(name) => renameColumn(c, name)} />
        {c.builtIn && c.label !== c.builtIn && <ButtonRow><Button kind="text" icon="undo" onClick={then(() => renameColumn(c, ""))}>Back to “{c.builtIn}”</Button></ButtonRow>}
        {c.own ? <SelectField label="Type" value={c.fieldType ?? "text"} options={FIELD_TYPES} onPick={(type) => changeField(c, { type }).then(onClose, () => {})} />
          : <Help small>{TYPE_NAMES[c.type]} · built in</Help>}
        {c.fieldType === "select" && (
          <TextField label="Choices, separated by commas" value={(c.choices ?? []).join(", ")} onDone={(choices) => changeField(c, { choices }, "Choices saved")} />
        )}
      </PopoverPart>
      <PopoverPart row>
        <Button kind="text" icon="arrow_upward" onClick={then(() => setTableLook({ sort: { key: c.key, dir: 1 } }))}>{up}</Button>
        <Button kind="text" icon="arrow_downward" onClick={then(() => setTableLook({ sort: { key: c.key, dir: -1 } }))}>{down}</Button>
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
          {c.key !== "notes" && (
            <Button kind="text" icon="view_kanban" onClick={then(() => setTableLook({ group: grouped ? "none" : `col:${c.key}` }))}>{grouped ? "Stop grouping" : "Group by this"}</Button>
          )}
          <Button kind="text" icon="visibility" onClick={then(() => hideColumn(c.key, true))}>Hide</Button>
          {c.own && <Button kind="danger" icon="delete" onClick={then(() => removeField(c))}>Delete field</Button>}
        </PopoverPart>
      )}
    </Popover>
  );
}
