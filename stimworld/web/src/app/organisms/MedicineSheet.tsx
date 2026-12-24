/* MedicineSheet (organism)
   For: an open medicine, with everything about it to see and change: what it is, when you take it, how it reminds you, and its supply and script.
   Remember: every change goes back through onChange with the part it belongs to, and the page saves it. Sections go in the order you edit them most: supply and script, when, reminders, then what it is. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { TextField } from "../atoms/TextField";
import { FactList } from "../molecules/FactList";
import { Fold } from "../molecules/Fold";
import { FormGrid } from "../molecules/FormGrid";
import { SideSheet } from "../molecules/SideSheet";
import { dateText } from "../state/health";
import type { Medicine, MedicineDetails } from "../state/types";
import { MedicineReminders } from "./MedicineReminders";
import { MedicineSupply } from "./MedicineSupply";
import { MedicineWhen } from "./MedicineWhen";
import styles from "./MedicineSheet.module.css";

export type MedicineChange =
  | { part: "medicine"; changes: Partial<Omit<MedicineDetails, "schedule" | "supply"> & { name: string }> }
  | { part: "schedule"; changes: Partial<MedicineDetails["schedule"]> }
  | { part: "supply"; changes: Partial<MedicineDetails["supply"]> };

export type MedicineSheetProps = {
  medicine: Medicine; others: Medicine[]; onChange: (change: MedicineChange) => void; onClose: () => void;
  onLog?: () => void; onRefill?: () => void; onHide?: () => void; onDelete?: () => void;
};

export function MedicineSheet({ medicine: m, others, onChange, onClose, onLog, onRefill, onHide, onDelete }: MedicineSheetProps) {
  const [full, setFull] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({ when: true, supply: true });
  const fold = (key: string) => ({ open: Boolean(open[key]), onToggle: (o: boolean) => setOpen({ ...open, [key]: o }) });
  const d = m.details, medicine = (changes: Extract<MedicineChange, { part: "medicine" }>["changes"]) => onChange({ part: "medicine", changes });
  return (
    <SideSheet title="Medicine" of={`medicine:${m.id}`} full={full} onFull={setFull} onClose={onClose}>
      <div className={styles.body}>
        <TextField label="Name" size="big" maxLength={80} value={m.name} onDone={(name) => medicine({ name })} />
        <div className={styles.buttons}>
          {onLog && <Button kind="filled" icon="add" onClick={onLog}>Log a dose</Button>}
          {onRefill && d.supply.enabled && <Button kind="tonal" icon="prescriptions" onClick={onRefill}>Refill</Button>}
        </div>
        <FactList facts={[
          { name: "Left", value: d.supply.enabled ? `${m.left} ${m.counted_as}s${m.runs_out ? `, runs out around ${dateText(m.runs_out)}` : ""}` : "Not tracked" },
          ...(m.script_by ? [{ name: "New script by", value: dateText(m.script_by) }] : []),
          ...(m.doctor_by ? [{ name: "See your doctor by", value: dateText(m.doctor_by) }] : []),
        ]} />
        <Fold title="Supply and script" hint={d.supply.enabled ? `${m.left} left` : "Not tracked"} {...fold("supply")}>
          <MedicineSupply supply={d.supply} countedAs={d.counted_as} onChange={(changes) => onChange({ part: "supply", changes })} />
        </Fold>
        <Fold title="When you take it" hint={d.schedule.enabled ? m.schedule : "No reminders"} {...fold("when")}>
          <MedicineWhen medicine={m} others={others} onChange={(changes) => onChange({ part: "schedule", changes })} />
        </Fold>
        {d.schedule.enabled && (
          <Fold title="Reminders" hint={{ once: "Once", gently: "Gently", firmly: "Firmly", custom: "Your way" }[d.schedule.nag]} {...fold("reminders")}>
            <MedicineReminders schedule={d.schedule} onChange={(changes) => onChange({ part: "schedule", changes })} />
          </Fold>
        )}
        <Fold title="What it is" hint={[d.dose != null ? `${d.dose} ${d.unit}`.trim() : "", d.counted_as].filter(Boolean).join(", ")} {...fold("what")}>
          <FormGrid>
          <TextField label="Strength" type="number" min="0" step="any" value={String(d.dose ?? "")} onDone={(v) => medicine({ dose: v === "" ? null : Number(v) })} />
          <TextField label="Unit" placeholder="mg, mcg, mL" maxLength={12} value={d.unit} onDone={(unit) => medicine({ unit })} />
          <TextField label="Counted as" placeholder="tablet, capsule, puff" maxLength={20} value={d.counted_as} onDone={(counted_as) => medicine({ counted_as })} />
          <TextField label="Usual amount" type="number" min="0" step="0.25" value={String(d.quantity)} onDone={(v) => medicine({ quantity: Number(v) })} />
          <TextField label="Group on Check-in" maxLength={40} value={d.group} onDone={(group) => medicine({ group })} />
          </FormGrid>
        </Fold>
        {(onHide || onDelete) && (
          <div className={styles.foot}>
            {onHide && <Button kind="text" icon="visibility_off" onClick={onHide}>Stop taking it</Button>}
            {onDelete && <Button kind="danger" icon="delete" onClick={onDelete}>Delete</Button>}
          </div>
        )}
      </div>
    </SideSheet>
  );
}
