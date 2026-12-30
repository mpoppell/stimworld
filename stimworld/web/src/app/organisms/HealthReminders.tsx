/* HealthReminders (organism)
   For: in Settings, how Health reminds you: which phones, browsers and speakers, pausing, quiet hours, snoozing, check-in and water reminders, waking up, and your sleep goal.
   Remember: shown only once Stimworld has the health log (until then they're Wellbeing's to change). Each change saves at once through onSave. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { SelectField } from "../atoms/SelectField";
import { Switch } from "../atoms/Switch";
import { TextField } from "../atoms/TextField";
import { ChipGroup } from "../molecules/ChipGroup";
import { FormGrid } from "../molecules/FormGrid";
import { dateText, pauseUntil, type PauseFor, timesFrom } from "../state/health";
import { haOptions, phoneName, toggled, whereRemindersGo } from "../state/settings";
import type { HealthSettings } from "../state/types";
import { SettingsCard } from "./SettingsCard";

export type HealthRemindersProps = { settings: HealthSettings; onSave: (changes: Partial<HealthSettings>) => unknown };

const SNOOZE = [5, 10, 15, 20, 30, 60].map((m) => [m, `${m} minutes`] as const);
const EVERY = [60, 90, 120, 180, 240].map((m) => [m, m % 60 ? `${m / 60} hours` : `${m / 60} hour${m === 60 ? "" : "s"}`] as const);
const PAUSE: readonly (readonly [PauseFor | "", string])[] = [["", "Pause…"], ["hour", "For an hour"], ["morning", "Until 8am"], ["day", "For a day"], ["week", "For a week"]];
const NAG = [["once", "Once"], ["gently", "Gently, every 30 minutes"], ["firmly", "Firmly, every 10 minutes"]] as const;

export function HealthReminders({ settings: s, onSave }: HealthRemindersProps) {
  const ha = haOptions();
  const paused = s.paused_until && new Date(s.paused_until) > new Date() ? new Date(s.paused_until) : null;
  const { phones, browsers } = whereRemindersGo(ha, s.devices);
  const summary = [paused && "Paused", s.quiet.enabled && `Quiet ${s.quiet.start}–${s.quiet.end}`, s.checkins.enabled && "check-ins", s.hydration.enabled && "water",
    `sleep goal ${s.sleep_goal} h`].filter(Boolean).join(", ");
  return (
    <SettingsCard name="health-reminders" title="Health reminders" summary={summary.charAt(0).toUpperCase() + summary.slice(1)}>
      <FormGrid title="Where they go">
        {phones.length > 0 && <ChipGroup title="Phones" icon="notifications" chosen={s.devices} onPick={(d) => onSave({ devices: toggled(s.devices, d) })}
          choices={phones.map((d) => ({ value: d, text: phoneName(d) }))} />}
        {browsers.length > 0 && <ChipGroup title="Browsers" icon="computer" chosen={s.devices} onPick={(d) => onSave({ devices: toggled(s.devices, d) })}
          choices={browsers.map((b) => ({ value: b.entity_id, text: b.name }))} />}
        {ha.speaker.length > 0 && <ChipGroup title="Announce on" icon="campaign" chosen={s.speakers} onPick={(m) => onSave({ speakers: toggled(s.speakers, m) })}
          choices={ha.speaker.map((m) => ({ value: m.entity_id, text: m.name }))} />}
        {s.speakers.length > 0 && <SelectField label="Voice" value={s.tts_entity ?? ""} options={[["", "Home Assistant's own"], ...ha.tts.map((t) => [t.entity_id, t.name] as const)]}
          onPick={(v) => onSave({ tts_entity: v || null })} />}
        {s.speakers.length > 0 && <Switch label="Only announce when you're home" on={s.announce_only_home} onChange={(announce_only_home) => onSave({ announce_only_home })} />}
      </FormGrid>
      <FormGrid title="Reminders">
        {paused ? <>
          <Help>{`Paused until ${paused.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}${paused.toDateString() === new Date().toDateString() ? "" : `, ${dateText(paused.toISOString().slice(0, 10))}`}: no notifications or announcements.`}</Help>
          <Button kind="tonal" icon="play_arrow" onClick={() => onSave({ paused_until: null })}>Resume reminders</Button>
        </> : <SelectField label="Pause reminders" value="" options={PAUSE} onPick={(v) => v && onSave({ paused_until: pauseUntil(v as PauseFor) })} />}
        <Switch label="Quiet hours: nothing sent or announced" on={s.quiet.enabled} onChange={(enabled) => onSave({ quiet: { ...s.quiet, enabled } })} />
        <TextField label="From" type="time" value={s.quiet.start} onDone={(start) => onSave({ quiet: { ...s.quiet, start } })} />
        <TextField label="Until" type="time" value={s.quiet.end} onDone={(end) => onSave({ quiet: { ...s.quiet, end } })} />
        <SelectField label="Snooze for" value={s.snooze_minutes} options={SNOOZE} onPick={(v) => onSave({ snooze_minutes: Number(v) })} />
        <Switch label="Doses due together in one notification" on={s.group_doses} onChange={(group_doses) => onSave({ group_doses })} />
        <Switch label="Keep reminders until answered" on={!s.swipe_away} onChange={(keep) => onSave({ swipe_away: !keep })} />
      </FormGrid>
      <FormGrid title="Check-in">
        <Switch label="Remind me to check in" on={s.checkins.enabled} onChange={(enabled) => onSave({ checkins: { ...s.checkins, enabled } })} />
        <TextField label="At" value={s.checkins.times.join(", ")} onDone={(text) => { const times = timesFrom(text); return times && onSave({ checkins: { ...s.checkins, times } }); }} />
        <SelectField label="Remind again" value={s.checkins.nag} options={NAG} onPick={(nag) => onSave({ checkins: { ...s.checkins, nag } })} />
      </FormGrid>
      <FormGrid title="Water">
        <Switch label="Remind me to drink water" on={s.hydration.enabled} onChange={(enabled) => onSave({ hydration: { ...s.hydration, enabled } })} />
        <SelectField label="When none logged for" value={s.hydration.every} options={EVERY} onPick={(v) => onSave({ hydration: { ...s.hydration, every: Number(v) } })} />
        <TextField label="From" type="time" value={s.hydration.start} onDone={(start) => onSave({ hydration: { ...s.hydration, start } })} />
        <TextField label="Until" type="time" value={s.hydration.end} onDone={(end) => onSave({ hydration: { ...s.hydration, end } })} />
      </FormGrid>
      <FormGrid title="Waking up and sleep">
        <TextField label="Up no earlier than" type="time" value={s.wake.earliest} onDone={(earliest) => onSave({ wake: { ...s.wake, earliest } })} />
        <TextField label="Remind anyway at" type="time" value={s.wake.fallback ?? ""} onDone={(v) => onSave({ wake: { ...s.wake, fallback: v || null } })} />
        <TextField label="Sleep goal (hours)" type="number" min={4} max={12} step={0.5} value={String(s.sleep_goal)} onDone={(v) => Number(v) > 0 && onSave({ sleep_goal: Number(v) })} />
      </FormGrid>
    </SettingsCard>
  );
}
