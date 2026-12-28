/* HomeWorkCard (organism)
   For: what makes Stimworld switch between Home and Work by itself (hours, days, where you are and holidays), and the hours you can work each day.
   Remember: the server does the switching (app/context.py). This only sets what it goes by. */
import { Help } from "../atoms/Help";
import { SelectField } from "../atoms/SelectField";
import { TextField } from "../atoms/TextField";
import { ChipGroup } from "../molecules/ChipGroup";
import { FormGrid } from "../molecules/FormGrid";
import { DAYS } from "../state/names";
import { CAPACITY, capacityLine, dayRange, entityOptions, haOptions, saveSettings, toggled, withCapacity } from "../state/settings";
import { useStore } from "../state/store";
import { SettingsCard } from "./SettingsCard";

export function HomeWorkCard() {
  const { S } = useStore();
  const st = S.settings, ha = haOptions();
  return (
    <SettingsCard name="home-work" title="Home and Work" summary={`Work ${dayRange(st.working_days)}, ${st.work_start} to ${st.work_end}`}>
      <Help>Auto shows Work at your work zone, the working-from-home choice when you're home during working hours, and Home the rest of the time.
        Right now: {S.context.auto_reason.toLowerCase()}.</Help>
      <ChipGroup title="Working days" choices={DAYS.map((text, n) => ({ value: String(n), text }))} chosen={st.working_days.map(String)}
        onPick={(day) => saveSettings({ working_days: toggled(st.working_days, Number(day)) })} />
      <FormGrid>
        {DAYS.map((day, n) => (
          <TextField key={day} label={`Hours you can work on ${day}`} type="number" value={String((st.capacity_hours ?? CAPACITY)[n])}
            onDone={(v) => saveSettings({ capacity_hours: withCapacity(st.capacity_hours, n, v) })} />
        ))}
      </FormGrid>
      <Help>{capacityLine(st.capacity_hours)}. The week's replay in the valley weighs the time you logged, and next week's plans, against these.</Help>
      <FormGrid>
        <TextField label="Work starts" type="time" value={st.work_start} onDone={(work_start) => saveSettings({ work_start })} />
        <TextField label="Work ends" type="time" value={st.work_end} onDone={(work_end) => saveSettings({ work_end })} />
        <SelectField label="Working from home shows" value={st.wfh_context} options={[["both", "Both"], ["work", "Work"], ["home", "Home"]]} onPick={(wfh_context) => saveSettings({ wfh_context })} />
        <SelectField label="Where you are comes from" value={st.presence_entity ?? ""} options={entityOptions(ha.person, "Nobody (time only)")} onPick={(presence_entity) => saveSettings({ presence_entity })} />
        <SelectField label="Your work zone" value={st.work_zone_name ?? ""} options={ha.zones.map((zone) => [zone, zone] as const)} onPick={(work_zone_name) => saveSettings({ work_zone_name })} />
        <SelectField label="Public holidays calendar" value={st.holiday_calendar ?? ""} options={entityOptions(ha.calendar, "None")} onPick={(holiday_calendar) => saveSettings({ holiday_calendar })} />
      </FormGrid>
    </SettingsCard>
  );
}
