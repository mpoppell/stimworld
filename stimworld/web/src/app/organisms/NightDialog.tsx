/* NightDialog (organism)
   For: changing when you went to sleep and woke up for one night, or removing the night.
   Remember: times are typed in this device's time and sent back as full times with their offset; the page saves them. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { TextField } from "../atoms/TextField";
import { FormGrid } from "../molecules/FormGrid";
import { Dialog } from "../molecules/Dialog";
import { dateText } from "../state/health";
import type { Night } from "../state/types";

export type NightDialogProps = { night: Night; onSave: (start: string, end: string) => void; onRemove?: () => void; onClose: () => void };

/** "2026-12-24T22:30:00+11:00" as this device's "2026-12-24T22:30", for a datetime field. */
export function localInput(iso: string): string {
  const d = new Date(iso), pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function NightDialog({ night, onSave, onRemove, onClose }: NightDialogProps) {
  const [start, setStart] = useState(localInput(night.start)), [end, setEnd] = useState(localInput(night.end));
  const ok = start && end && start < end;
  return (
    <Dialog title="Change this night" subtitle={`The night before ${dateText(night.night)}`} size="small" onClose={onClose}
      foot={<>
        {onRemove && <Button kind="text" icon="delete" onClick={onRemove}>Remove night</Button>}
        <Button kind="filled" disabled={!ok} onClick={() => onSave(new Date(start).toISOString(), new Date(end).toISOString())}>Save</Button>
      </>}>
      <FormGrid>
        <TextField label="Went to sleep" type="datetime-local" value={start} onText={setStart} data-focus />
        <TextField label="Woke up" type="datetime-local" value={end} onText={setEnd} />
      </FormGrid>
    </Dialog>
  );
}
