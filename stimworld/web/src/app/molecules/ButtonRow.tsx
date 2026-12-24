/* ButtonRow (molecule)
   For: a few buttons, or a small field and its button, side by side.
   Remember: "end" puts them at the right, for finishing something. */
import type { ReactNode } from "react";
import styles from "./ButtonRow.module.css";

export function ButtonRow({ end, children }: { end?: boolean; children: ReactNode }) {
  return <div className={`${styles.row} ${end ? styles.end : ""}`}>{children}</div>;
}
