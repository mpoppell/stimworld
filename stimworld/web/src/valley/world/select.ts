/* select (world)
   For: picking a place or a task, which opens its card and flies there.
   Remember: select(null) goes back to today's list. */
import { changed } from "./changes";
import { selected, setSelected, setSheet } from "./chosen";
import { focusOn } from "./focus";
import { places, taskOf } from "./places";

/** A phone or a narrow window, where the list and the editor are sheets at the bottom. */
export const narrow = () => matchMedia("(max-width:899px)").matches;

export function select(key: string | null) {
  if (key && key.startsWith("task:") && !taskOf(+key.slice(5))) key = null; // gone since (done elsewhere, or moved off Today)
  const again = key === selected, group = key && places[key]?.group;
  setSelected(key);
  if (group && !again) focusOn(group);
  if (key && narrow()) setSheet(true);
  changed();
}
