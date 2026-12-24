/* Button (atom)
   For: anything you press that has words on it. With an `href` it's a link that looks like one.
   Remember: use "filled" for the one main action on screen, and quieter kinds for the rest. */
import type { ComponentProps } from "react";
import { safeHref } from "../state/links";
import styles from "./Button.module.css";
import { Icon } from "./Icon";

export type ButtonProps = Omit<ComponentProps<"button">, "className"> & {
  /** From loudest to quietest. "danger" is a text button for deleting things.
   *  "inverse", "onError" and "onColour" are text buttons for a dark message bar, a red one and a coloured card. */
  kind: "filled" | "tonal" | "outlined" | "text" | "danger" | "inverse" | "onError" | "onColour";
  /** Name of an icon to show before the words. */
  icon?: string;
  /** "small" fits in a row of a list. "large" is for reading across a room. */
  size?: "small" | "normal" | "large";
  /** Where it goes, for a link. */
  href?: string;
  target?: "_top" | "_blank";
};

export function Button({ kind, icon, size = "normal", href, target, type = "button", children, ...rest }: ButtonProps) {
  const look = [styles.button, styles[kind], size !== "normal" && styles[size]].filter(Boolean).join(" ");
  const inside = <>{icon && <Icon name={icon} size={18} />}{children}</>;
  if (href === undefined) return <button {...rest} type={type} className={look}>{inside}</button>;
  return <a {...rest as ComponentProps<"a">} href={safeHref(href) ?? undefined} target={target} rel="noopener" className={look}>{inside}</a>;
}
