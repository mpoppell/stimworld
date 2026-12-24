/* When (organism)
   For: planning a task in a tap: a day, next week, a date, or a time today.
   Remember: on a phone, swiping a task to the left opens this. */
import { TextField } from "../atoms/TextField";
import { Dialog } from "../molecules/Dialog";
import { type Pick, PickList } from "../molecules/PickList";
import { act } from "../state/api";
import { addDays, dayName, mondayOf, shortDate, todayIso } from "../state/dates";
import { closeDialog, type DialogProps, openPlanner } from "../state/dialogs";
import { useStore } from "../state/store";

export function When({ item }: DialogProps["when"]) {
  const { ui } = useStore();
  const today = todayIso(), nextMonday = addDays(mondayOf(today), 7);
  const set = (day: string | null, week: string | null | undefined, said: string) => {
    closeDialog();
    act("PATCH", `api/items/${item.id}`, { planned_day: day, ...(week !== undefined && { planned_week: week }) }, `${item.title}: ${said}`);
  };
  const atATime = () => {
    if (ui.view !== "today") location.hash = "#/today";
    openPlanner(today, item.id);
  };
  const pick = (icon: string, text: string, onPick: () => void, note?: string): Pick => ({ key: text, icon, text, note, onPick });
  return (
    <Dialog title="When?" subtitle={item.title} size="small" onClose={closeDialog}>
      <PickList roomy picks={[
        pick("today", "Today", () => set(today, undefined, "today")),
        pick("schedule", "At a time today", atATime, "Opens your day"),
        pick("event", "Tomorrow", () => set(addDays(today, 1), undefined, "tomorrow")),
        pick("view_week", "Next week", () => set(null, nextMonday, "next week"), `Week of ${shortDate(nextMonday)}`),
        ...(item.planned_day || item.planned_week ? [pick("close", "No day", () => set(null, null, "no day"), "Take it off the plan")] : []),
      ]} />
      <TextField label="Or pick a day" type="date" value={item.planned_day ?? ""} onText={(day) => { if (day) set(day, undefined, dayName(day)); }} />
    </Dialog>
  );
}
