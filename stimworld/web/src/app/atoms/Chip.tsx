/* Chip (atom)
   For: a small button to choose or take away one of several things, such as a filter or a stream.
   Remember: give `pressed` when it's on or off. Leave it out when pressing it does something else. */
import type { ComponentProps, ReactNode } from "react";
import styles from "./Chip.module.css";
import { Dot } from "./Dot";
import { Icon } from "./Icon";

export type ChipProps = Omit<ComponentProps<"button">, "className"> & {
  pressed?: boolean;
  icon?: string;
  /** A stream's colour, shown as a dot. */
  dot?: string;
  /** A marker's name, such as "focus": it has a colour of its own when on. */
  marker?: string;
  /** Something after the words. */
  trail?: ReactNode;
};

export function Chip({ pressed, icon, dot, marker, trail, children, ...rest }: ChipProps) {
  const shown = pressed && !dot ? "check" : icon;
  return (
    <button {...rest} type="button" className={`${styles.chip} ${pressed && marker ? styles[marker] : ""}`} aria-pressed={pressed}>
      {shown && <Icon name={shown} size={18} />}{dot && <Dot colour={dot} size={10} />}{children}{trail}
    </button>
  );
}
