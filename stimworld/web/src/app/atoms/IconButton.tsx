/* IconButton (atom)
   For: a round button with only an icon on it, where words wouldn't fit. With an `href` it's a link.
   Remember: the label shows as a tooltip and is what screen readers say, so say what it does. */
import type { ComponentProps } from "react";
import { safeHref } from "../state/links";
import { Icon, type IconSize } from "./Icon";
import styles from "./IconButton.module.css";

export type IconButtonProps = Omit<ComponentProps<"button">, "className" | "children" | "title"> & {
  /** Name of the icon, from app/static/icons.js. */
  icon: string;
  /** What the button does, such as "Edit". */
  label: string;
  /** "accent" is a coloured icon, "tonal" has a coloured background, "on" is brighter still, for something running,
   *  and "onColour" takes the colour of the words around it. */
  kind?: "plain" | "accent" | "tonal" | "on" | "onColour";
  /** Its width and height. */
  size?: 28 | 32 | 36 | 40;
  iconSize?: IconSize;
  /** Stay out of sight until whatever holds it says so, by setting --shy to "visible". */
  shy?: boolean;
  /** Where it goes, for a link. */
  href?: string;
  target?: "_top" | "_blank";
};

export function IconButton({ icon, label, kind = "plain", size = 40, iconSize = 24, shy, href, target, type = "button", ...rest }: IconButtonProps) {
  const look = [styles.button, kind !== "plain" && styles[kind], size !== 40 && styles[`s${size}`], shy && styles.shy].filter(Boolean).join(" ");
  const shared = { title: label, "aria-label": label, ...rest, className: look, children: <Icon name={icon} size={iconSize} /> };
  if (href === undefined) return <button {...shared} type={type} />;
  return <a {...shared as ComponentProps<"a">} href={safeHref(href) ?? undefined} target={target} rel="noopener" />;
}
