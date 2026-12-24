/* PanelTab (atom)
   For: the big buttons that open something from the edge of the screen: Build, Settings and Today's tasks.
   Remember: the bigger component says where it goes. */
import type { ButtonHTMLAttributes, Ref } from "react";
import styles from "./PanelTab.module.css";

export type PanelTabProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** "low" fits along the bottom of a phone. */
  size?: "normal" | "low";
  ref?: Ref<HTMLButtonElement>;
};

export function PanelTab({ size = "normal", className = "", ...rest }: PanelTabProps) {
  return <button type="button" className={`${styles.tab} ${styles[size]} ${className}`} {...rest} />;
}
