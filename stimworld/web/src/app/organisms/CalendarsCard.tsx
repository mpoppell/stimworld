/* CalendarsCard (organism)
   For: choosing which calendars show on Today, and on which side.
   Remember: the list comes from Home Assistant, so it can take a moment. */
import { Help } from "../atoms/Help";
import { Hint } from "../atoms/Hint";
import { Segments } from "../atoms/Segments";
import { label } from "../state/names";
import { haOptions, saveSettings } from "../state/settings";
import { useStore } from "../state/store";
import type { AppStatus, Dict } from "../state/types";
import styles from "./CalendarsCard.module.css";
import { SettingsCard } from "./SettingsCard";

const SIDES = [{ value: "home", text: "Home" }, { value: "work", text: "Work" }, { value: "off", text: "Off" }];

export function CalendarsCard() {
  const { S } = useStore();
  const ha = haOptions(), sides: Dict<string> = S.settings.calendars ?? {}, status = (S.agenda?.status ?? {}) as Dict<AppStatus>;
  const sideOf = (id: string) => sides[id] || "off";
  const shown = ha.calendar.filter((c) => sideOf(c.entity_id) !== "off").map((c) => `${c.name} (${label(sideOf(c.entity_id))})`);
  return (
    <SettingsCard name="calendars" title="Calendars" summary={shown.join(", ") || "None on Today"}>
      <Help>Events from these calendars show on Today in time order, with Home or Work tasks. Only each event's title, time, place and meeting link are read: never its description.</Help>
      {!ha.calendar.length && <Hint>{ha.ready ? "No calendars in Home Assistant yet." : "Looking for your calendars…"}</Hint>}
      {ha.calendar.map(({ entity_id: id, name }) => (
        <div key={id} className={styles.line}>
          <span>{name}{status[id] && <small className={status[id].ok ? undefined : styles.trouble}> · {status[id].ok ? `${status[id].count} today` : status[id].error}</small>}</span>
          <Segments label={name} size="small" choices={SIDES} value={sideOf(id)}
            onPick={(side) => saveSettings({ calendars: { ...sides, [id]: side } }, side === "off" ? `${name} is off Today` : `${name} shows with ${label(side)}`)} />
        </div>
      ))}
    </SettingsCard>
  );
}
