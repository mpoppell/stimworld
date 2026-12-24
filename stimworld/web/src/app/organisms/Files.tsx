/* Files (organism)
   For: the photos, receipts and manuals of a task, place or thing, and adding one.
   Remember: `title` goes in the new file's name. Files need Airtable, so without it this says how to set it up. */
import { useRef, useState } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { FileTile } from "../molecules/FileTile";
import { addFile, FILE_KINDS, type FileOwner, filesFor, removeFile } from "../state/files";
import { useStore } from "../state/store";
import styles from "./Files.module.css";

export function Files({ owner, title }: { owner: FileOwner; title: string }) {
  const { S } = useStore();
  const [kind, setKind] = useState(FILE_KINDS[0]);
  const chooser = useRef<HTMLInputElement>(null);
  const files = filesFor(owner);
  return (
    <div className={styles.files}>
      {files.length > 0 && (
        <ul className={styles.list} aria-label="Files">
          {files.map((f) => <FileTile key={f.id} name={f.name} kind={f.kind} href={f.url} picture={f.thumb ? `api/files/${f.id}/thumb` : undefined} onRemove={() => removeFile(f)} />)}
        </ul>
      )}
      {S.register.files_ready ? (
        <div className={styles.add}>
          <select aria-label="Kind of file" value={kind} onChange={(e) => setKind(e.target.value)}>{FILE_KINDS.map((k) => <option key={k}>{k}</option>)}</select>
          <input ref={chooser} type="file" accept="image/*,application/pdf" hidden onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) addFile(owner, file, kind, title);
          }} />
          <Button kind="text" icon="add_photo_alternate" onClick={() => chooser.current!.click()}>Add file</Button>
        </div>
      ) : <Help small>To add photos and receipts, put your Airtable token and base in the Stimworld app's Configuration.</Help>}
    </div>
  );
}
