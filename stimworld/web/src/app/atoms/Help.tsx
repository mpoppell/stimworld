/* Help (atom)
   For: a quiet line that explains what's beside or under it.
   Remember: for a list with nothing in it, use Hint. */
import type { ReactNode } from "react";
import styles from "./Help.module.css";

export function Help({ small, children }: { small?: boolean; children: ReactNode }) {
  return <p className={`${styles.help} ${small ? styles.small : ""}`}>{children}</p>;
}
