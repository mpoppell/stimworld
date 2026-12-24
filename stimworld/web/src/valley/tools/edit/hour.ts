/* hour (tool)
   For: the time of day while editing.
   Remember: it's separate from the time in the settings. */
import { changed } from "../../world/changes";
import { renderer } from "../../world/renderer";
import { EDIT } from "../../world/view";
import { lightFor } from "../../land/light";

/** The hour in words, such as "6:30am, dawn". */
export const hourText = (h: number) => {
  const hh = Math.floor(h) % 24, mm = Math.round((h - Math.floor(h)) * 60), part = h < 5.6 || h >= 21.2 ? "night" : h < 7.6 ? "dawn" : h < 19.6 ? "day" : "dusk";
  return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, "0")}${hh < 12 ? "am" : "pm"}, ${part}`;
};
export function setHour(h: number) {
  EDIT.hour = h; try { localStorage.setItem("landfall-edit-hour", String(h)); } catch (e) {}
  lightFor(h); renderer.shadowMap.needsUpdate = true; changed();
}
