/* UseTemplate (organism)
   For: making a task and its subtasks from a template, planned around a start day you choose, with each task's day shown before you make them.
   Remember: a blank start day leaves every task unplanned. The new top task opens once it's made. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { SelectField } from "../atoms/SelectField";
import { TextField } from "../atoms/TextField";
import { ButtonRow } from "../molecules/ButtonRow";
import { Dialog } from "../molecules/Dialog";
import { longDay, todayIso } from "../state/dates";
import { closeDialog, type DialogProps } from "../state/dialogs";
import { openTask } from "../state/sheet";
import { useStore } from "../state/store";
import { templateRows, templates, useTemplate } from "../state/templates";
import styles from "./UseTemplate.module.css";

export function UseTemplate({ id }: DialogProps["use-template"]) {
  useStore();
  const all = templates();
  const [chosen, setChosen] = useState(id ?? all[0]?.id ?? ""), [start, setStart] = useState(todayIso()), [busy, setBusy] = useState(false);
  const t = all.find((x) => x.id === chosen);
  const make = async () => {
    if (!t) return;
    setBusy(true);
    try {
      const top = await useTemplate(t.id, start);
      closeDialog();
      if (top) openTask(top);
    } finally { setBusy(false); }
  };
  return (
    <Dialog title="Make from a template" onClose={closeDialog}
      foot={<ButtonRow end><Button kind="text" onClick={closeDialog}>Cancel</Button><Button kind="filled" icon="add" disabled={!t || busy} onClick={make}>Make {t ? templateRows(t, "").length : ""} tasks</Button></ButtonRow>}>
      {all.length === 0 ? <Help>No templates yet. Open a task and choose Save as template under More details.</Help> : <>
        <SelectField label="Template" value={chosen} options={all.map((x) => [x.id, x.name] as const)} onPick={setChosen} />
        <TextField label="Start day" type="date" value={start} onText={setStart} />
        {t && (
          <ul className={styles.rows} aria-label="Tasks it makes">
            {templateRows(t, start).map((r) => (
              <li key={r.key} style={{ paddingInlineStart: `calc(var(--sp-20) * ${r.depth})` }}>
                <span>{r.title}</span><small>{r.day ? longDay(r.day) : "Not planned"}</small>
              </li>
            ))}
          </ul>
        )}
      </>}
    </Dialog>
  );
}
