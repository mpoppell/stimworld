/* SectionTitle (atom)
   For: the small coloured heading over a list or a part of a page.
   Remember: it brings its own space above and below. */
import type { ReactNode } from "react";
import styles from "./SectionTitle.module.css";

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className={styles.title}>{children}</h3>;
}
