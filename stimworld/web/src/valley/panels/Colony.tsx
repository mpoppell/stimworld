/* Colony (panel)
   For: how the colony's doing: your home's readings, then the places worth a look.
   Remember: a reading that isn't known shows a dash. */
import { useValley } from "../world/changes";
import { DATA, isReclaimed, kw, pct, SUPPLY } from "../world/day";
import { select } from "../world/select";
import { PlaceLine } from "../molecules/PlaceLine";
import { ruins } from "../organisms/ruins/list";
import styles from "./Colony.module.css";

export function Colony() {
  useValley();
  const { water, power, weather, dee, doses, meetings, day } = DATA;
  const readings: [string, string][] = [["Battery", pct(power.battery)], ["Solar", kw(power.solar)], ["Weather", weather || "—"]];
  if (water) readings.unshift(["Water", `${water.today} of ${water.goal || 8}`]);
  if (dee) readings.push(["Dee", dee[0].toUpperCase() + dee.slice(1)]);

  const due = doses.filter((x) => x.due && !x.taken).length, next = doses.find((x) => !x.taken), ruin = Math.max(0, ruins.findIndex((r) => !isReclaimed(r.R)));
  const places: [string, string, string][] = [
    ["stores", "Supplies", `${SUPPLY.n ?? 0} to build with, stacked by the hauler`],
    ["clinic", "Clinic", due ? `${due} dose${due > 1 ? "s" : ""} due now` : next ? `Next: ${next.name}, ${next.at}` : "All doses taken"],
    ["power", "Power plant", `Battery ${pct(power.battery)}`],
    ["plaza", "Meeting place", meetings.length ? `${meetings.length} meeting${meetings.length > 1 ? "s" : ""} today` : "No meetings today"],
    [`ruin:${ruin}`, "Ruins", `${ruins.filter((r) => isReclaimed(r.R)).length} of ${ruins.length} reclaimed`],
    ["ship", "The hauler", "Daily checks"], ["oasis", "The spring", `Day ${day}`],
  ];
  return (
    <>
      <dl className={styles.readings}>{readings.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      <ul className={styles.places}>{places.map(([key, title, about]) => <li key={key}><PlaceLine title={title} about={about} placeKey={key} onOpen={select} end="arrow" /></li>)}</ul>
    </>
  );
}
