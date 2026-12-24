/* Kicker (atom)
   For: the small line above a title that says what kind of thing it is.
   Remember: keep it to a few words. */
import type { ReactNode } from "react";
import styles from "./Kicker.module.css";

export function Kicker({ children }: { children: ReactNode }) {
  return <div className={styles.kicker} data-part="kind">{children}</div>;
}
