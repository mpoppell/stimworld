/* PomodoroCard (organism)
   For: how long focus rounds and breaks are, and which start by themselves.
   Remember: a change counts from the next round, not the one that's running. Meetings pause only focus rounds, never breaks. */
import { Switch } from "../atoms/Switch";
import { TextField } from "../atoms/TextField";
import { FormGrid } from "../molecules/FormGrid";
import { saveSettings } from "../state/settings";
import { useStore } from "../state/store";
import { SettingsCard } from "./SettingsCard";

const LENGTHS: [key: string, text: string, most: number][] = [
  ["focus", "Focus (minutes)", 240], ["short_break", "Short break (minutes)", 240], ["long_break", "Long break (minutes)", 240], ["rounds", "Rounds before a long break", 12],
];

export function PomodoroCard() {
  const p = useStore().S.settings.pomodoro;
  const save = (key: string, value: number | boolean) => saveSettings({ pomodoro: { [key]: value } });
  return (
    <SettingsCard name="pomodoro" title="Pomodoro" summary={`${p.focus} min focus, ${p.short_break} min break, ${p.long_break} min after ${p.rounds} rounds`}>
      <FormGrid>
        {LENGTHS.map(([key, text, most]) => <TextField key={key} label={text} type="number" min={1} max={most} value={String(p[key])} onDone={(n) => save(key, Number(n))} />)}
      </FormGrid>
      <div>
        <Switch label="Start breaks by themselves" on={p.auto_start_breaks} onChange={(on) => save("auto_start_breaks", on)} />
        <Switch label="Start the next focus round by itself" on={p.auto_start_focus} onChange={(on) => save("auto_start_focus", on)} />
        <Switch label="Pause focus for meetings on Work calendars" on={p.pause_for_meetings} onChange={(on) => save("pause_for_meetings", on)} />
      </div>
    </SettingsCard>
  );
}
