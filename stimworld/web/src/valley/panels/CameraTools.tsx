/* CameraTools (panel)
   For: the buttons that zoom, turn, and go back to the whole valley.
   Remember: they do the same as a wheel, a drag and the keys, for anyone who'd rather press. */
import { useValley } from "../world/changes";
import { selected, sheet } from "../world/chosen";
import { select } from "../world/select";
import { EDIT, fly, goal, HOME, zoomTo } from "../world/view";
import { Panel } from "../atoms/Panel";
import styles from "./CameraTools.module.css";

const TOOLS: [string, string, string, () => void][] = [
  ["zin", "+", "Zoom in", () => zoomTo(goal.dist * 0.8)],
  ["zout", "−", "Zoom out", () => zoomTo(goal.dist * 1.25)],
  ["spin", "⟳", "Turn the view", () => { goal.yaw -= Math.PI / 4; }],
  ["home", "⌂", "Back to the whole valley", () => { fly(HOME); select(null); }],
];

export function CameraTools() {
  useValley();
  const where = EDIT.cityOn ? styles.building : EDIT.on ? styles.editing : "";
  return (
    <Panel id="tools" className={`${styles.tools} ${where} ${sheet || selected ? styles.behind : ""}`}>
      {TOOLS.map(([id, sign, label, press]) => <button key={id} id={id} type="button" aria-label={label} onClick={press}>{sign}</button>)}
    </Panel>
  );
}
