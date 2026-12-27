/* TaskFields (organism)
   For: fields of your own in the open task (Cost, Supplier, Stage…), each saved as you leave it, and a way to add or change the fields.
   Remember: the fields are shared by everyone and made by Everything accounts, in the table's Fields; the values are kept with the task (state/task-fields). */
import { Button } from "../atoms/Button";
import { Label } from "../atoms/Label";
import { openDialog } from "../state/dialogs";
import { fieldsFilled, saveTaskField, taskFieldDefs } from "../state/task-fields";
import type { Item } from "../state/types";
import { ThingField } from "./ThingFields";
import styles from "./TaskFields.module.css";

export type TaskFieldsProps = { item: Item; /** Whether this account can add and change the fields themselves. */ manage?: boolean };

export function TaskFields({ item, manage = false }: TaskFieldsProps) {
  const defs = taskFieldDefs();
  if (!defs.length && !manage) return null;
  const short = defs.filter((f) => f.type !== "longtext"), long = defs.filter((f) => f.type === "longtext");
  const draw = (f: (typeof defs)[number]) => <ThingField key={f.key} field={f} value={item.fields?.[f.key]} onChange={saveTaskField(item, f.key)} />;
  return (
    <div className={styles.fields}>
      <Label>Fields{defs.length > 0 && <span className={styles.count}> {fieldsFilled(item)} filled in</span>}</Label>
      {short.length > 0 && <div className={styles.two}>{short.map(draw)}</div>}
      {long.map(draw)}
      {manage && <div><Button kind="text" icon={defs.length ? "edit" : "add"} onClick={() => openDialog("table-fields", { table: "tasks" })}>{defs.length ? "Change fields" : "Add a field"}</Button></div>}
    </div>
  );
}
