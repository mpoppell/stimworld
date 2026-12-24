/* AddThing (organism)
   For: adding a place or thing, with whatever details are known about it.
   Remember: nothing is saved until Add. Once it's there, ThingSheet changes it. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { SelectField } from "../atoms/SelectField";
import { TextField } from "../atoms/TextField";
import { Dialog } from "../molecules/Dialog";
import { act } from "../state/api";
import { closeAfter, closeDialog, type DialogProps, revealThing } from "../state/dialogs";
import { openThing } from "../state/sheet";
import { useStore } from "../state/store";
import { type FieldDef, fieldsFor, NOTES } from "../state/thing-fields";
import { THING_KINDS, THING_STATUS, thingOptions } from "../state/things";
import type { Dict } from "../state/types";
import styles from "./AddThing.module.css";
import { ThingField } from "./ThingFields";

export function AddThing({ inside, kind: first = "thing" }: DialogProps["add-thing"]) {
  const { ui } = useStore();
  const [name, setName] = useState(""), [kind, setKind] = useState(first), [status, setStatus] = useState("owned");
  const [parent, setParent] = useState(String(inside ?? "")), [details, setDetails] = useState<Dict<string | null>>({});
  const add = async () => {
    const made = await closeAfter(act("POST", "api/things", { name, kind, status, parent_id: parent ? Number(parent) : null, details }, `Added ${name}`)).catch(() => null);
    if (!made?.thing) return;
    if (ui.view === "blueprint") revealThing(made.thing.id);
    openThing(made.thing.id);
  };
  const fields = fieldsFor(kind, details);
  const draw = (f: FieldDef) => <ThingField key={f.key} field={f} value={details[f.key]} onChange={(value) => setDetails((now) => ({ ...now, [f.key]: value }))} />;
  return (
    <Dialog title="Add a place or thing" onClose={closeDialog} foot={<Button kind="filled" icon="check" onClick={add}>Add</Button>}>
      <TextField label="Name" data-focus maxLength={200} value={name} onText={setName} />
      <div className={styles.two}>
        <SelectField label="Kind" value={kind} options={Object.entries(THING_KINDS).map(([k, t]) => [k, t.name] as const)} onPick={setKind} />
        <SelectField label="Status" value={status} options={Object.entries(THING_STATUS)} onPick={setStatus} />
      </div>
      <SelectField label="Inside" value={parent} options={[["", "Nowhere (top level)"], ...thingOptions()]} onPick={setParent} />
      <div className={styles.two}>{fields.filter((f) => f.type !== "longtext").map(draw)}</div>
      {fields.filter((f) => f.type === "longtext").map(draw)}
      {draw(NOTES)}
    </Dialog>
  );
}
