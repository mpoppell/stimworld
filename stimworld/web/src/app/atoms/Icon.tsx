/* Icon (atom)
   For: one of Stimworld's icons, in the colour of the text around it.
   Remember: screen readers skip it, so whatever holds it has to say what it means. */
import "@static/icons.js";
import styles from "./Icon.module.css";

export type IconProps = {
  /** A name from app/static/icons.js, such as "edit". */
  name: string;
  /** "small" is the size used beside words, such as in a button. */
  size?: "normal" | "small";
};

export function Icon({ name, size = "normal" }: IconProps) {
  return (
    <svg viewBox="0 -960 960 960" aria-hidden="true" className={`${styles.icon} ${styles[size]}`}>
      <path d={window.SW_ICONS[name] ?? ""} />
    </svg>
  );
}
