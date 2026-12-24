/* AsanaNote (organism)
   For: one of a task's notes in Asana: reading it, and editing it here.
   Remember: an edit waits for Sync to Asana, so it stays open, and marked, until it's sent or discarded.
   Use timesSent in its key, so sending closes it. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Label } from "../atoms/Label";
import { SyncLabel } from "../atoms/SyncLabel";
import { TextField } from "../atoms/TextField";
import { useStore } from "../state/store";
import { holdEdit, waitingText } from "../state/to-send";
import type { Item } from "../state/types";
import styles from "./AsanaNote.module.css";

export function AsanaNote({ item, note: { name, text } }: { item: Item; note: { name: string; text: string } }) {
  useStore();
  const typed = waitingText(item.id, "Asana", name);
  const [editing, setEditing] = useState(typed !== undefined);
  const discard = () => { holdEdit(item, "Asana", name, text, text); setEditing(false); };
  if (editing) {
    return (
      <div className={`${styles.note} ${typed !== undefined ? styles.waiting : ""}`}>
        <TextField label={<SyncLabel text={name} app="Asana" />} rows={4} maxLength={4000} value={typed ?? text} autoFocus onText={(t) => holdEdit(item, "Asana", name, t, text)}
          onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); discard(); } }} />
        <div className={styles.foot}><Help small>Waits for Sync to Asana (Ctrl+S)</Help><Button kind="text" onClick={discard}>Discard</Button></div>
      </div>
    );
  }
  return (
    <div className={styles.note}>
      <div className={styles.head}><Label small>{name}</Label>{text && <Button kind="text" icon="edit_note" onClick={() => setEditing(true)}>Edit</Button>}</div>
      {text ? <><p>{text}</p><Help>In Asana. Edits go to Asana when you sync.</Help></>
        : <span className={styles.add}><Button kind="text" icon="add" onClick={() => setEditing(true)}>Add {name}</Button></span>}
    </div>
  );
}
