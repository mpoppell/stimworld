/* RefillDialog (organism)
   For: saying how many came in a refill, and the new script if there was one.
   Remember: it starts at the pack size, or the last refill; the page saves what onSave is given. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { TextField } from "../atoms/TextField";
import { FormGrid } from "../molecules/FormGrid";
import { Dialog } from "../molecules/Dialog";
import type { Medicine } from "../state/types";

export type Refill = { quantity: number; new_script?: { repeats: number; expires: string | null } };
export type RefillDialogProps = { medicine: Medicine; onSave: (refill: Refill) => void; onClose: () => void };

export function RefillDialog({ medicine: m, onSave, onClose }: RefillDialogProps) {
  const s = m.details.supply;
  const [quantity, setQuantity] = useState(String(s.pack ?? s.supplied ?? "")), [repeats, setRepeats] = useState(""), [expires, setExpires] = useState("");
  const n = Number(quantity), ok = n > 0 && n <= 10000;
  const save = () => onSave({ quantity: n, ...(repeats !== "" ? { new_script: { repeats: Number(repeats), expires: expires || null } } : {}) });
  return (
    <Dialog title={`Refill ${m.name}`} size="small" onClose={onClose} foot={<Button kind="filled" disabled={!ok} onClick={save}>Save</Button>}>
      <FormGrid>
        <TextField label={`How many ${m.counted_as}s`} type="number" min={1} value={quantity} onText={setQuantity} data-focus />
      </FormGrid>
      <FormGrid title="A new script (leave empty if not)">
        <TextField label="Repeats" type="number" min={0} value={repeats} onText={setRepeats} />
        <TextField label="Script ends" type="date" value={expires} onText={setExpires} />
      </FormGrid>
    </Dialog>
  );
}
