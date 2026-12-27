/* RepeatField (organism)
   For: a task's Repeat in the open task: Never, Daily, Weekdays, Weekly, Monthly, Yearly or Custom (every N days, weeks, months or years, on ticked days, and On a schedule or After it's done).
   Remember: only tasks made in Stimworld repeat (state/repeat canRepeat); the page decides whether to show it. Completing a repeating task makes the next one. */
import { useState } from "react";
import { Chip } from "../atoms/Chip";
import { Label } from "../atoms/Label";
import { Segments } from "../atoms/Segments";
import { SmallSelect } from "../atoms/SmallSelect";
import { DAYS, PRESETS, presetOf, type Repeat, repeatText, ruleFor, setRepeat } from "../state/repeat";
import type { Item } from "../state/types";
import styles from "./RepeatField.module.css";

const UNITS: [Repeat["unit"], string][] = [["day", "days"], ["week", "weeks"], ["month", "months"], ["year", "years"]];

export function RepeatField({ item }: { item: Item }) {
  const rule = item.repeat ?? null;
  const [chose, setChose] = useState(false);  // Custom picked: a plain rule shows as Custom until another choice
  const preset = chose && rule ? "custom" : presetOf(rule);
  const save = (next: Repeat | null) => setRepeat(item, next);
  const change = (more: Partial<Repeat>) => rule && save({ ...rule, ...more });
  const pick = (p: string) => {
    setChose(p === "custom");
    return p === "custom" ? save(rule ?? { every: 1, unit: "week" }) : save(ruleFor(p as Parameters<typeof ruleFor>[0], item.planned_day ?? undefined));
  };
  return (
    <div className={styles.field}>
      <Label>Repeat</Label>
      <div className={styles.row}>
        <SmallSelect label="Repeat" value={preset} options={PRESETS} onPick={pick} />
        {rule && <span className={styles.says}>{repeatText(rule)}</span>}
      </div>
      {preset === "custom" && rule && (
        <div className={styles.custom}>
          <label className={styles.every}>Every
            <input type="number" min={1} max={366} value={rule.every} aria-label="Every how many"
              onChange={(e) => { const n = Number(e.target.value); if (n >= 1 && n <= 366) void change({ every: n }); }} />
          </label>
          <SmallSelect label="Days, weeks, months or years" value={rule.unit} options={UNITS}
            onPick={(unit) => change({ unit: unit as Repeat["unit"], on: undefined, by: undefined })} />
          {rule.unit === "week" && !rule.after_done && (
            <span className={styles.days} role="group" aria-label="On">
              {DAYS.map((name, d) => (
                <Chip key={name} pressed={rule.on?.includes(d) ?? false}
                  onClick={() => change({ on: rule.on?.includes(d) ? rule.on.filter((x) => x !== d) : [...(rule.on ?? []), d].sort() })}>{name}</Chip>
              ))}
            </span>
          )}
          {rule.unit === "month" && !rule.after_done && (
            <SmallSelect label="On" value={rule.by === "weekday" ? "weekday" : "date"} options={[["date", "The same date"], ["weekday", "The same weekday"]]}
              onPick={(by) => change({ by: by as Repeat["by"] })} />
          )}
          <Segments label="Counting" size="small" value={rule.after_done ? "done" : "schedule"} onPick={(v) => change({ after_done: v === "done" || undefined })}
            choices={[{ value: "schedule", text: "On a schedule" }, { value: "done", text: "After it's done" }]} />
        </div>
      )}
    </div>
  );
}
