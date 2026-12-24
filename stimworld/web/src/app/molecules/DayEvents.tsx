/* DayEvents (molecule)
   For: a short look at a day's calendar in its column on Week: how much is meetings, then the first few events.
   Remember: the Schedule is the full version. Pass only events for the side that's showing, Home or Work. */
import { Dot } from "../atoms/Dot";
import type { DayEvent } from "../state/agenda";
import { minutes, now, timeOfDay } from "../state/dates";
import { safeHref, windowFor } from "../state/links";
import { label } from "../state/names";
import styles from "./DayEvents.module.css";

const SHOWN = 3;  // the rest are a press away

export type DayEventsProps = {
  allDay: DayEvent[];
  meetings: DayEvent[];
  /** How long the working day is, in minutes, which is the bar's full width. */
  workday: number;
  /** The day is over. */
  past?: boolean;
  onMore: () => void;
};

export function DayEvents({ allDay, meetings, workday, past, onMore }: DayEventsProps) {
  const busy = meetings.reduce((sum, e) => sum + Math.round((+new Date(e.end) - +new Date(e.start)) / 60_000), 0);
  const more = meetings.length - SHOWN;
  return (
    <>
      {busy > 0 && (
        <div className={styles.load} title={`${minutes(busy)} of meetings`}>
          <span style={{ width: `${Math.min(100, Math.round((busy / workday) * 100))}%` }} />
          <small>{meetings.length} {meetings.length === 1 ? "meeting" : "meetings"}, {minutes(busy)}</small>
        </div>
      )}
      {(allDay.length > 0 || meetings.length > 0) && (
        <ul className={`${styles.events} ${past ? styles.past : ""}`}>
          {allDay.map((e) => <li key={e.id} className={styles.allDay} title={label(e.context)}><Dot context={e.context} size={6} />{e.title}</li>)}
          {meetings.slice(0, SHOWN).map((e) => {
            const line = <><Dot context={e.context} size={6} /><b>{e.began ? "…" : timeOfDay(new Date(e.start))}</b> {e.title}</>;
            return (
              <li key={e.id} className={new Date(e.end) <= now() ? styles.ended : undefined}
                title={[e.title, e.location, e.link && `Open in ${e.link_app}`].filter(Boolean).join(", ")}>
                {e.link ? <a href={safeHref(e.link) ?? undefined} target={windowFor(e.link)} rel="noopener">{line}</a> : line}
              </li>
            );
          })}
          {more > 0 && <li className={styles.more}><button type="button" onClick={onMore}>{more} more</button></li>}
        </ul>
      )}
    </>
  );
}
