/* TableFields (organism)
   For: choosing which columns a table shows, and adding fields of your own to the Blueprint's.
   Remember: a field of your own shows in the thing's sheet too, for everyone. Which columns show is only for this device. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { CheckLine } from "../atoms/CheckLine";
import { IconButton } from "../atoms/IconButton";
import { SelectField } from "../atoms/SelectField";
import { TextField } from "../atoms/TextField";
import { ButtonRow } from "../molecules/ButtonRow";
import { Dialog } from "../molecules/Dialog";
import { FormGrid } from "../molecules/FormGrid";
import { closeDialog, type DialogProps } from "../state/dialogs";
import { useStore } from "../state/store";
import { hideIn } from "../state/table";
import { addField, FIELD_TYPES, removeField } from "../state/table-fields";
import { tableModel } from "../state/tables";
import { toast } from "../state/toast";
import styles from "./TableFields.module.css";

export function TableFields({ table: which = "blueprint" }: DialogProps["table-fields"]) {
  useStore();
  const table = tableModel(which);
  const [name, setName] = useState(""), [type, setType] = useState("text"), [choices, setChoices] = useState("");
  const { hidden } = table.look();
  const add = async () => {
    if (!name.trim()) { toast("Give the field a name"); return; }
    await addField(table, name.trim(), type, choices);
    setName(""); setType("text"); setChoices("");
  };
  return (
    <Dialog title="Fields" phone="full" onClose={closeDialog}>
      <p>Tick the columns to show. Drag a column's heading in the table to move it.</p>
      <ul className={styles.list}>
        {table.columns().filter((c) => !c.fixed).map((c) => (
          <li key={c.key}>
            <CheckLine text={c.label} note={c.own ? "your field" : undefined} checked={!hidden.includes(c.key)} onChange={(show) => hideIn(table, c.key, !show)} />
            {c.own && <IconButton icon="delete" label={`Remove ${c.label}`} onClick={() => removeField(table, c)} />}
          </li>
        ))}
      </ul>
      {table.ownFields && <>
        <FormGrid title="Add a field">
          <TextField label="Name" maxLength={60} value={name} onText={setName} />
          <SelectField label="Type" value={type} options={FIELD_TYPES} onPick={setType} />
        </FormGrid>
        {type === "select" && <TextField label="Choices, separated by commas" value={choices} onText={setChoices} />}
        <ButtonRow><Button kind="tonal" icon="add" onClick={add}>Add field</Button></ButtonRow>
      </>}
    </Dialog>
  );
}
