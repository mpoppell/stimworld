/* CellCard (organism)
   For: on a phone, changing one field of a thing from the Blueprint's table, in a card that rises from the bottom.
   Remember: a field with choices saves as soon as one is tapped; a typed one saves with Save or Enter. The rules for each field are in state/cells. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { TextField } from "../atoms/TextField";
import { ButtonRow } from "../molecules/ButtonRow";
import { Dialog } from "../molecules/Dialog";
import { PickList } from "../molecules/PickList";
import { act } from "../state/api";
import { tableColumns } from "../state/blueprint-table";
import { cellChange, cellChoices, cellValue } from "../state/cells";
import { closeDialog, type DialogProps } from "../state/dialogs";
import { openThing } from "../state/sheet";
import { thingOptions } from "../state/things";
import { register } from "../state/things";
import styles from "./CellCard.module.css";

export function CellCard({ thing: id, column: key }: DialogProps["cell-card"]) {
  const t = register().things.find((x) => x.id === id), column = tableColumns().find((c) => c.key === key);
  const [text, setText] = useState(t ? cellValue(t, key) : "");
  if (!t || !column) return null;
  const choices = cellChoices(t, column, thingOptions()), now = cellValue(t, key);
  const save = (value: string) => { closeDialog(); if (value !== now) void act("PATCH", `api/things/${t.id}`, cellChange(key, value)); };
  const open = <Button kind="text" icon="open_in_full" onClick={() => { closeDialog(); openThing(t.id); }}>{`Open ${t.name}`}</Button>;
  const typed = column.type === "number" || column.type === "date" || column.type === "url" ? column.type : "text";
  return (
    <Dialog title={column.label} subtitle={t.name} onClose={closeDialog}
      foot={<ButtonRow>{open}{!choices && <><Button kind="text" onClick={closeDialog}>Cancel</Button><Button kind="filled" onClick={() => save(text)}>Save</Button></>}</ButtonRow>}>
      {choices
        ? <PickList roomy label={column.label} picks={choices.map(([value, label]) => ({
            key: value || "none", text: label.trim(), icon: value === now ? "check" : "", onPick: () => save(value) }))} />
        : <div className={styles.typed}>
            <TextField label={column.label} type={typed} data-focus value={text} onText={setText} rows={column.type === "longtext" ? 4 : undefined}
              onKeyDown={(e) => { if (e.key === "Enter" && column.type !== "longtext") { e.preventDefault(); save(text); } }} />
          </div>}
    </Dialog>
  );
}
