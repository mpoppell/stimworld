/* MedicineReminders (organism)
   For: how a medicine's reminders nag: once, gently, firmly or your own timing; becoming hard to miss (an alarm, announced on speakers); and the Home Assistant switches kept in step when it's taken.
   Remember: changes go back through onChange; the page saves them. Reminders go only to your phone. */
import { Help } from "../atoms/Help";
import { Segments } from "../atoms/Segments";
import { Switch } from "../atoms/Switch";
import { TextField } from "../atoms/TextField";
import { FormGrid } from "../molecules/FormGrid";
import type { MedicineDetails } from "../state/types";
import styles from "./MedicineReminders.module.css";

type Schedule = MedicineDetails["schedule"];

export function MedicineReminders({ schedule: s, onChange }: { schedule: Schedule; onChange: (changes: Partial<Schedule>) => void }) {
  return (
    <div className={styles.reminders}>
      <Segments label="How it reminds you" choices={[{ value: "once", text: "Once" }, { value: "gently", text: "Gently" }, { value: "firmly", text: "Firmly" }, { value: "custom", text: "My way" }]}
        value={s.nag} onPick={(nag) => onChange({ nag: nag as Schedule["nag"] })} />
      {s.nag === "custom" && (
        <FormGrid>
          <TextField label="Remind again every (minutes)" type="number" min="1" value={String(s.nag_every)} onDone={(v) => onChange({ nag_every: Number(v) })} />
          <TextField label="Times to remind again" type="number" min="0" value={String(s.nag_repeats ?? "")} onDone={(v) => onChange({ nag_repeats: v === "" ? null : Number(v) })} />
        </FormGrid>
      )}
      <Switch label="Make it hard to miss when it isn't answered" on={s.hard_to_miss} onChange={(hard_to_miss) => onChange({ hard_to_miss })} />
      {s.hard_to_miss && <>
        <TextField label="From this reminder on" type="number" min="1" value={String(s.hard_after)} onDone={(v) => onChange({ hard_after: Number(v) })} />
        <Switch label="Ring as an alarm, even on Do Not Disturb" on={s.alarm_sound} onChange={(alarm_sound) => onChange({ alarm_sound })} />
        <Switch label="Also announce it on the speakers" on={s.announce} onChange={(announce) => onChange({ announce })} />
        {s.announce && <Help small>Announcements say the medicine's name, and anyone nearby hears them.</Help>}
      </>}
      <FormGrid title="Keep Home Assistant in step">
        <TextField label="Turn on when taken (input_boolean)" placeholder="input_boolean.took_it" value={s.linked_entity ?? ""} onDone={(v) => onChange({ linked_entity: v || null })} />
        <TextField label="Set the time taken (input_datetime)" placeholder="input_datetime.took_it_at" value={s.linked_time_entity ?? ""} onDone={(v) => onChange({ linked_time_entity: v || null })} />
      </FormGrid>
    </div>
  );
}
