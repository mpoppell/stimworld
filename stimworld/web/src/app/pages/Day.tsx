/* Day (page)
   For: the Calendar's Day, for any day: one head with Previous day, Today and Next day, then today's sections or another day's.
   Remember: today shows focus, next up, the water meter and the meeting questions (the page Today); another day shows its schedule and tasks (the page WeekDay). Its page name is "today", and ui.day is the day (null for today). */
import { Button } from "../atoms/Button";
import { IconButton } from "../atoms/IconButton";
import { Tag } from "../atoms/Tag";
import { PageHead } from "../molecules/PageHead";
import { dayName, longDay, todayIso } from "../state/dates";
import { useStore } from "../state/store";
import { dayBeside, openDay } from "../state/week";
import styles from "./Day.module.css";
import { Today } from "./Today";
import { WeekDay } from "./WeekDay";

export function Day() {
  const { ui } = useStore();
  const day: string = ui.day ?? todayIso(), today = day === todayIso(), name = dayName(day);
  return (
    <div className={styles.page}>
      <PageHead title={longDay(day)} note={today ? <Tag>Today</Tag> : ["Tomorrow", "Yesterday"].includes(name) && name}>
        <IconButton icon="chevron_left" label="Previous day" onClick={() => openDay(dayBeside(day, -1))} />
        {!today && <Button kind="text" onClick={() => openDay(todayIso())}>Today</Button>}
        <IconButton icon="chevron_right" label="Next day" onClick={() => openDay(dayBeside(day, 1))} />
      </PageHead>
      {today ? <Today /> : <WeekDay key={day} day={day} />}
    </div>
  );
}
