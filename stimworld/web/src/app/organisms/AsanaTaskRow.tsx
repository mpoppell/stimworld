/* AsanaTaskRow (organism)
   For: someone else's Asana task that this one waits for: a line, which opens to show its notes.
   Remember: it's only for reading. The arrow opens it in Asana. */
import { useState } from "react";
import { Help } from "../atoms/Help";
import { IconButton } from "../atoms/IconButton";
import { Label } from "../atoms/Label";
import { ConnectionRow } from "../molecules/ConnectionRow";
import { ago } from "../state/dates";
import { asanaLine, type AsanaTask } from "../state/task-links";
import styles from "./AsanaTaskRow.module.css";

export function AsanaTaskRow({ task: t, icon }: { task: AsanaTask; icon: string }) {
  const [open, setOpen] = useState(false);
  const where = [t.parent && `Part of ${t.parent}`, t.project && `In ${t.project}`].filter(Boolean).join(". ");
  return (
    <ConnectionRow icon={t.completed ? "check_circle_fill" : icon} title={t.name} note={asanaLine(t)} done={t.completed} expanded={open} onOpen={() => setOpen(!open)}
      action={<IconButton icon="open_in_new" label={`Open ${t.name} in Asana`} href={t.link} target="_blank" />}>
      {open && (
        <div className={styles.details}>
          {where && <p>{where}</p>}
          {t.notes?.map((n) => <div key={n.name}><Label small>{n.name}</Label><p>{n.text}</p></div>)}
          <Help>{t.assignee ? `${t.assignee}'s task` : "Nobody's task yet"}, read from Asana{t.modified_at ? `. Last changed there ${ago(t.modified_at)}` : ""}.</Help>
        </div>
      )}
    </ConnectionRow>
  );
}
