/* SampleNote (panel)
   For: saying that the day on show is made up, when there's no Stimworld to ask.
   Remember: it goes as soon as the day is your own. */
import { useValley } from "../world/changes";
import { selected, sheet } from "../world/chosen";
import { isLive } from "../world/live";
import { EDIT } from "../world/view";
import styles from "./SampleNote.module.css";

export function SampleNote() {
  useValley();
  if (isLive() || EDIT.on || EDIT.cityOn) return null;
  return <div id="sample" className={`${styles.note} ${sheet || selected ? styles.behind : ""}`}>Sample tasks and readings: nothing here is saved</div>;
}
