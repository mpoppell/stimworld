/* MedicineSupply (organism)
   For: a medicine's supply and script: how many you have and how many a day, the usual refill, the supply date, repeats, when the script was written and ends, the early-supply rule, when to warn you, and every supply so far.
   Remember: changes go back through onChange; the page saves them. Supply left is worked out from what you had at the count, less what you've taken since. */
import { Switch } from "../atoms/Switch";
import { TextField } from "../atoms/TextField";
import { FormGrid } from "../molecules/FormGrid";
import { Fold } from "../molecules/Fold";
import { dateText } from "../state/health";
import type { MedicineDetails } from "../state/types";
import { useState } from "react";
import styles from "./MedicineSupply.module.css";

type Supply = MedicineDetails["supply"];
const num = (text: string) => (text === "" ? null : Number(text));

export function MedicineSupply({ supply: s, countedAs, onChange }: { supply: Supply; countedAs: string; onChange: (changes: Partial<Supply>) => void }) {
  const [history, setHistory] = useState(false);
  const word = `${countedAs || "dose"}s`;
  return (
    <div className={styles.supply}>
      <Switch label="Keep track of how many I have" on={s.enabled} onChange={(enabled) => onChange({ enabled })} />
      {s.enabled && <>
        <FormGrid title="Supply">
          <TextField label={`${word[0].toUpperCase()}${word.slice(1)} I had`} type="number" min="0" value={String(s.count ?? "")} onDone={(v) => onChange({ count: num(v) })} />
          <TextField label="Counted on" type="date" value={(s.count_at ?? "").slice(0, 10)} onDone={(v) => onChange({ count_at: v || null })} />
          <TextField label="How many a day" type="number" min="0" step="0.25" value={String(s.per_day ?? "")} placeholder="From your reminders" onDone={(v) => onChange({ per_day: num(v) })} />
          <TextField label="Usual refill" type="number" min="0" value={String(s.pack ?? "")} onDone={(v) => onChange({ pack: num(v) })} />
        </FormGrid>
        <FormGrid title="Script">
          <TextField label="Supply date" type="date" value={s.last_refill ?? ""} onDone={(v) => onChange({ last_refill: v || null })} />
          <TextField label="How many came" type="number" min="0" value={String(s.supplied ?? "")} onDone={(v) => onChange({ supplied: num(v) })} />
          <TextField label="Repeats left" type="number" min="0" value={String(s.repeats ?? "")} onDone={(v) => onChange({ repeats: num(v) })} />
          <TextField label="Prescribed date" type="date" value={s.prescribed ?? ""} onDone={(v) => onChange({ prescribed: v || null })} />
          <TextField label="Repeats on the script" type="number" min="0" value={String(s.script_repeats ?? "")} onDone={(v) => onChange({ script_repeats: num(v) })} />
          <TextField label="Script ends" type="date" value={s.expires ?? ""} onDone={(v) => onChange({ expires: v || null })} />
          <TextField label="Can't refill again for (days)" type="number" min="0" value={String(s.refill_gap ?? "")} onDone={(v) => onChange({ refill_gap: num(v) })} />
        </FormGrid>
        <FormGrid title="Warn me">
          <TextField label="Days before I run out" type="number" min="0" value={String(s.warn_low)} onDone={(v) => onChange({ warn_low: Number(v) })} />
          <TextField label="Days before I need a new script" type="number" min="0" value={String(s.warn_script)} onDone={(v) => onChange({ warn_script: Number(v) })} />
        </FormGrid>
        {s.history.length > 0 && (
          <Fold title="Supplies so far" hint={`${s.history.length}`} open={history} onToggle={setHistory}>
            <ul className={styles.history}>{[...s.history].reverse().map((h) => <li key={h.day}><span>{dateText(h.day)}</span><span>{`${h.quantity} ${word}`}</span></li>)}</ul>
          </Fold>
        )}
      </>}
    </div>
  );
}
