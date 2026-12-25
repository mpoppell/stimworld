/* TaskCellCard (organism)
   For: changing one field of a task from the table, in a card that rises from the bottom: on a phone for every field, and for its streams anywhere.
   Remember: a field with choices saves as soon as one is tapped; a typed one saves with Save or Enter. Moving to a stream goes through state/drop. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { TextField } from "../atoms/TextField";
import { ButtonRow } from "../molecules/ButtonRow";
import { Dialog } from "../molecules/Dialog";
import { PickList } from "../molecules/PickList";
import { closeDialog, type DialogProps } from "../state/dialogs";
import { openTask } from "../state/sheet";
import { S } from "../state/store";
import { saveTaskCell, taskCellChoices, taskCellKind, taskCellValue } from "../state/task-cells";
import { taskColumns } from "../state/task-table";
import styles from "./TaskCellCard.module.css";

export function TaskCellCard({ task: id, column: key }: DialogProps["task-card"]) {
  const i = S.items.find((x) => x.id === id), column = taskColumns().find((c) => c.key === key);
  const [text, setText] = useState(i ? taskCellValue(i, key) : "");
  if (!i || !column) return null;
  const kind = taskCellKind(i, key), choices = taskCellChoices(key), now = taskCellValue(i, key);
  const save = (value: string) => { closeDialog(); void saveTaskCell(i, key, value); };
  const open = <Button kind="text" icon="open_in_full" onClick={() => { closeDialog(); openTask(i.id); }}>Open the task</Button>;
  const typed = kind === "date" || kind === "number" ? kind : "text";
  return (
    <Dialog title={key === "streams" ? "Move to a stream" : column.label} subtitle={i.title} onClose={closeDialog}
      foot={<ButtonRow>{open}{!choices && <><Button kind="text" onClick={closeDialog}>Cancel</Button><Button kind="filled" onClick={() => save(text)}>Save</Button></>}</ButtonRow>}>
      {choices
        ? <PickList roomy label={column.label} picks={choices.map(([value, label]) => ({
            key: value, text: label, icon: value === now ? "check" : "", onPick: () => save(value) }))} />
        : <div className={styles.typed}>
            <TextField label={column.label} type={typed} data-focus value={text} onText={setText}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(text); } }} />
          </div>}
    </Dialog>
  );
}
