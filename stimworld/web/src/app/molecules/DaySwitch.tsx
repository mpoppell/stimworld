/* DaySwitch (molecule)
   For: the Calendar's Day or Week.
   Remember: it only says which is picked; going there is the `onPick` it's given. */
import { Segments } from "../atoms/Segments";

export type DaySwitchProps = { value: "day" | "week"; onPick: (value: "day" | "week") => void };
const CHOICES = [{ value: "day", text: "Day", icon: "today" }, { value: "week", text: "Week", icon: "view_week" }];

export function DaySwitch({ value, onPick }: DaySwitchProps) {
  return <Segments label="Calendar shows" size="small" choices={CHOICES} value={value} onPick={(v) => onPick(v as "day" | "week")} />;
}
