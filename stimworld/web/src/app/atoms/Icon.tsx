/* Icon (atom)
   For: one of Stimworld's icons, in the colour of the text around it.
   Remember: screen readers skip it, so whatever holds it has to say what it means. */
import "@static/icons.js";
import { iconSize } from "../state/icons";
import styles from "./Icon.module.css";

export type IconSize = 14 | 16 | 18 | 20 | 24 | 32 | 36;
export type IconProps = {
  /** A name from app/static/icons.js, such as "edit". */
  name: string;
  /** Its width and height, snapped to the shared sizes (state/icons). Beside words, 18 or less looks right. */
  size?: IconSize;
};

export function Icon({ name, size = 24 }: IconProps) {
  return (
    <svg viewBox="0 -960 960 960" aria-hidden="true" className={styles.icon} style={{ width: iconSize(size), height: iconSize(size) }}>
      <path d={window.SW_ICONS[name] ?? ""} />
    </svg>
  );
}
