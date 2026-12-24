/* Panel (atom)
   For: the cream sheet that anything floating over the valley sits on.
   Remember: the bigger component says where it goes. */
import type { HTMLAttributes, Ref } from "react";
import styles from "./Panel.module.css";

export type PanelProps = HTMLAttributes<HTMLElement> & {
  as?: "div" | "section" | "nav";
  ref?: Ref<any>;
};

export function Panel({ as: Tag = "div", className = "", ...rest }: PanelProps) {
  return <Tag className={`${styles.panel} ${className}`} {...rest} />;
}
