/* Label (atom)
   For: the quiet heading over a group in a window or a side sheet.
   Remember: on a page, use SectionTitle. "small" is for a group inside a group. */
import type { ReactNode } from "react";
import styles from "./Label.module.css";

export function Label({ small, children }: { small?: boolean; children: ReactNode }) {
  return <h3 className={`${styles.label} ${small ? styles.small : ""}`}>{children}</h3>;
}
