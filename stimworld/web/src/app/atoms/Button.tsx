/* Button (atom)
   For: anything you press that has words on it.
   Remember: use "filled" for the one main action on screen, and quieter kinds for the rest. */
import type { ComponentProps } from "react";
import styles from "./Button.module.css";
import { Icon } from "./Icon";

export type ButtonProps = Omit<ComponentProps<"button">, "className"> & {
  /** From loudest to quietest. "danger" is a text button for deleting things.
   *  "inverse" and "onError" are text buttons for a dark message bar and a red one. */
  kind: "filled" | "tonal" | "outlined" | "text" | "danger" | "inverse" | "onError";
  /** Name of an icon to show before the words. */
  icon?: string;
};

export function Button({ kind, icon, type = "button", children, ...rest }: ButtonProps) {
  return (
    <button {...rest} type={type} className={`${styles.button} ${styles[kind]}`}>
      {icon && <Icon name={icon} size="small" />}
      {children}
    </button>
  );
}
