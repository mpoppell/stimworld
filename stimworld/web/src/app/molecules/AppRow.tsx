/* AppRow (molecule)
   For: an app Stimworld works with, how it's doing, and the one thing to do about it.
   Remember: goes in a <ul>. */
import type { ReactNode } from "react";
import { Icon } from "../atoms/Icon";
import { Standing } from "../atoms/Standing";
import type { AppConnection } from "../state/connections";
import styles from "./AppRow.module.css";

export function AppRow({ app: { icon, name, standing, text }, children }: { app: Omit<AppConnection, "id">; children?: ReactNode }) {
  return (
    <li className={styles.row}>
      <span className={`${styles.icon} ${styles[standing] ?? ""}`}><Icon name={icon} /></span>
      <div><div className={styles.name}>{name}<Standing kind={standing} /></div><div className={styles.text}>{text}</div></div>
      <span className={styles.button}>{children}</span>
    </li>
  );
}
