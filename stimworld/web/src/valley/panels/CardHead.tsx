/* CardHead (panel)
   For: the top of a card: what kind of thing it is, its name, and a line about it.
   Remember: the button back to the list is SidePanel's. */
import type { ReactNode } from "react";
import { Kicker } from "../atoms/Kicker";
import styles from "./CardHead.module.css";

export function CardHead({ kind, title, children }: { kind?: string; title?: string; children?: ReactNode }) {
  return <><Kicker>{kind}</Kicker><h2 className={styles.title}>{title}</h2>{children && <p className={styles.words}>{children}</p>}</>;
}
