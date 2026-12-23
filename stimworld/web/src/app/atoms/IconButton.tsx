/* IconButton (atom)
   For: a round button with only an icon on it, where words wouldn't fit.
   Remember: the label shows as a tooltip and is what screen readers say, so say what it does. */
import type { ComponentProps } from "react";
import { Icon } from "./Icon";
import styles from "./IconButton.module.css";

export type IconButtonProps = Omit<ComponentProps<"button">, "className" | "children" | "title" | "aria-label"> & {
  /** Name of the icon, from app/static/icons.js. */
  icon: string;
  /** What the button does, such as "Edit". */
  label: string;
  /** Give it a coloured background. */
  tonal?: boolean;
};

export function IconButton({ icon, label, tonal = false, type = "button", ...rest }: IconButtonProps) {
  return (
    <button {...rest} type={type} title={label} aria-label={label} className={tonal ? `${styles.button} ${styles.tonal}` : styles.button}>
      <Icon name={icon} />
    </button>
  );
}
