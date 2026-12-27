/* DaySwitch (molecule)
   For: the Calendar's Day, Week or Month.
   Remember: it only says which is picked; going there is the `onPick` it's given. */
import { Segments } from "../atoms/Segments";

export type Sub = "day" | "week" | "month";
export type DaySwitchProps = { value: Sub; onPick: (value: Sub) => void };
const CHOICES = [{ value: "day", text: "Day", icon: "today" }, { value: "week", text: "Week", icon: "view_week" }, { value: "month", text: "Month", icon: "calendar_month" }];

export function DaySwitch({ value, onPick }: DaySwitchProps) {
  return <Segments label="Calendar shows" size="small" choices={CHOICES} value={value} onPick={(v) => onPick(v as Sub)} />;
}
