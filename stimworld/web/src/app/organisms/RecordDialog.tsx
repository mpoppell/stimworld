/* RecordDialog (organism)
   For: adding or changing one medical record: what kind it is, its title, where it stands, its date, who and notes.
   Remember: the kinds and where each can stand are Wellbeing's; the page saves what onSave is given. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { SelectField } from "../atoms/SelectField";
import { TextField } from "../atoms/TextField";
import { FormGrid } from "../molecules/FormGrid";
import { Dialog } from "../molecules/Dialog";
import type { MedicalRecord } from "../state/types";

type Kind = MedicalRecord["kind"];
export const KINDS: readonly (readonly [Kind, string])[] = [["visit", "Appointment"], ["ask", "To bring up"], ["issue", "Health issue"],
  ["allergy", "Allergy"], ["vaccination", "Vaccination"], ["procedure", "Procedure"], ["test", "Test result"], ["record", "Something to keep"]];
const STATUSES: Record<Kind, readonly (readonly [string, string])[]> = {
  issue: [["active", "Active"], ["managed", "Under control"], ["resolved", "Resolved"]], ask: [["open", "To do"], ["done", "Done"]],
  allergy: [["active", "Active"], ["resolved", "Resolved"]], visit: [], vaccination: [], procedure: [], test: [], record: [],
};

export type RecordFields = Pick<MedicalRecord, "kind" | "title" | "status" | "who" | "notes"> & { due_day: string | null; start_day: string | null };
export type RecordDialogProps = { record?: MedicalRecord; onSave: (fields: RecordFields) => void; onDelete?: () => void; onClose: () => void };

export function RecordDialog({ record, onSave, onDelete, onClose }: RecordDialogProps) {
  const [f, setF] = useState<RecordFields>({ kind: record?.kind ?? "visit", title: record?.title ?? "", status: record?.status ?? null,
    who: record?.who ?? null, notes: record?.notes ?? "", due_day: record?.due_day ?? null, start_day: record?.start_day ?? null });
  const set = (changes: Partial<RecordFields>) => setF({ ...f, ...changes });
  const statuses = STATUSES[f.kind], dated = f.kind === "visit" ? "due_day" : "start_day";
  return (
    <Dialog title={record ? "Change record" : "Add a record"} onClose={onClose}
      foot={<>
        {onDelete && <Button kind="text" icon="delete" onClick={onDelete}>Delete</Button>}
        <Button kind="filled" disabled={!f.title.trim()} onClick={() => onSave({ ...f, status: statuses.length ? f.status ?? statuses[0][0] : null })}>Save</Button>
      </>}>
      <FormGrid>
        <SelectField label="Kind" value={f.kind} options={KINDS} onPick={(v) => set({ kind: v as Kind, status: null })} />
        <TextField label="Title" value={f.title} onText={(title) => set({ title })} data-focus />
        {statuses.length > 0 && <SelectField label="Where it stands" value={f.status ?? statuses[0][0]} options={statuses} onPick={(status) => set({ status })} />}
        <TextField label={f.kind === "visit" ? "Date" : "Since"} type="date" value={f[dated] ?? ""} onText={(v) => set({ [dated]: v || null })} />
        <TextField label="Who" value={f.who ?? ""} onText={(v) => set({ who: v || null })} />
      </FormGrid>
      <TextField label="Notes" rows={3} value={f.notes} onText={(notes) => set({ notes })} />
    </Dialog>
  );
}
