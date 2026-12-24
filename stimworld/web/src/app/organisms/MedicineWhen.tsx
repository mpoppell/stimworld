/* MedicineWhen (organism)
   For: when a medicine is taken: at set times (with how many at each), after another dose, or when you wake; on which days; how late is too late, and how early still counts.
   Remember: changes are given back through onChange as only the settings that changed; the page saves them. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { IconButton } from "../atoms/IconButton";
import { Segments } from "../atoms/Segments";
import { SelectField } from "../atoms/SelectField";
import { Switch } from "../atoms/Switch";
import { TextField } from "../atoms/TextField";
import { ChipGroup } from "../molecules/ChipGroup";
import { FormGrid } from "../molecules/FormGrid";
import type { Medicine, MedicineDetails } from "../state/types";
import styles from "./MedicineWhen.module.css";

type Schedule = MedicineDetails["schedule"];
export type MedicineWhenProps = { medicine: Medicine; others: Medicine[]; onChange: (changes: Partial<Schedule>) => void };

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const num = (text: string) => (text === "" ? null : Number(text));

export function MedicineWhen({ medicine, others, onChange }: MedicineWhenProps) {
  const s = medicine.details.schedule, word = medicine.details.counted_as || "dose";
  return (
    <div className={styles.when}>
      <Switch label="Remind me to take it" on={s.enabled} onChange={(enabled) => onChange({ enabled })} />
      {s.enabled && <>
        <Segments label="When" choices={[{ value: "times", text: "At set times" }, { value: "after", text: "After a dose" }, { value: "wake", text: "When I wake" }]}
          value={s.mode} onPick={(mode) => onChange({ mode: mode as Schedule["mode"] })} />
        {s.mode === "times" && (
          <div className={styles.times}>
            {s.times.map((t, i) => (
              <div key={i} className={styles.time}>
                <TextField label="Time" type="time" value={t} onDone={(v) => onChange({ times: s.times.map((x, j) => (j === i ? v : x)) })} />
                <TextField label={`How many ${word}s`} type="number" step="0.25" min="0" value={String(s.amounts[t] ?? medicine.details.quantity)}
                  onDone={(v) => onChange({ amounts: { ...s.amounts, [t]: Number(v) } })} />
                {s.times.length > 1 && <IconButton icon="delete" label={`Remove ${t}`} onClick={() => onChange({ times: s.times.filter((_, j) => j !== i) })} />}
              </div>
            ))}
            <Button kind="text" icon="add" onClick={() => onChange({ times: [...s.times, "12:00"] })}>Add a time</Button>
          </div>
        )}
        {s.mode === "after" && (
          <FormGrid>
            <SelectField label="After taking" value={s.after[0]?.tracker_id ?? medicine.id} options={[medicine, ...others].map((m) => [m.id, m.id === medicine.id ? `${m.name} (itself)` : m.name] as const)}
              onPick={(v) => onChange({ after: [{ tracker_id: Number(v), minutes: s.after[0]?.minutes ?? 180 }] })} />
            <TextField label="Minutes after" type="number" min="0" value={String(s.after[0]?.minutes ?? 180)}
              onDone={(v) => onChange({ after: [{ tracker_id: s.after[0]?.tracker_id ?? medicine.id, minutes: Number(v) }] })} />
            <TextField label="At most a day" type="number" min="1" value={String(s.max_per_day ?? "")} onDone={(v) => onChange({ max_per_day: num(v) })} />
          </FormGrid>
        )}
        {s.mode === "wake" && <TextField label="Minutes after you wake" type="number" min="0" value={String(s.wake_after)} onDone={(v) => onChange({ wake_after: Number(v) })} />}
        <Segments label="Days" choices={[{ value: "daily", text: "Every day" }, { value: "weekdays", text: "Some days" }, { value: "interval", text: "Every few days" }]}
          value={s.days.mode} onPick={(mode) => onChange({ days: { ...s.days, mode: mode as Schedule["days"]["mode"] } })} />
        {s.days.mode === "weekdays" && <ChipGroup title="On" choices={DAYS.map((d, i) => ({ value: String(i), text: d }))} chosen={s.days.weekdays.map(String)}
          onPick={(v) => { const d = Number(v); onChange({ days: { ...s.days, weekdays: s.days.weekdays.includes(d) ? s.days.weekdays.filter((x) => x !== d) : [...s.days.weekdays, d].sort() } }); }} />}
        {s.days.mode === "interval" && <TextField label="Every this many days" type="number" min="2" value={String(s.days.every)} onDone={(v) => onChange({ days: { ...s.days, every: Number(v) } })} />}
        <FormGrid title="Taking it late or early">
          <TextField label="Latest time to take it" type="time" value={s.latest_time ?? ""} onDone={(v) => onChange({ latest_time: v || null })} />
          <TextField label="Counts if taken up to (minutes early)" type="number" min="0" value={String(s.early_window)} onDone={(v) => onChange({ early_window: Number(v) })} />
        </FormGrid>
        <Help small>After the latest time, the reminder stops and asks whether to skip it or take it anyway.</Help>
      </>}
      <FormGrid title="Only on some days">
        <TextField label="Home Assistant reading" placeholder="sensor.pollen" value={s.only_when?.entity_id ?? ""}
          onDone={(v) => onChange({ only_when: v ? { entity_id: v, at_least: s.only_when?.at_least ?? 1 } : null })} />
        <TextField label="When it's at least" value={String(s.only_when?.at_least ?? "")}
          onDone={(v) => onChange({ only_when: s.only_when ? { ...s.only_when, at_least: Number.isNaN(Number(v)) ? v : Number(v) } : null })} />
      </FormGrid>
    </div>
  );
}
