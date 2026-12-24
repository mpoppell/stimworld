/* FormGrid (molecule)
   For: fields side by side where there's room, and under each other where there isn't.
   Remember: with a "title" they're one named group. */
import type { ReactNode } from "react";
import { Label } from "../atoms/Label";
import styles from "./FormGrid.module.css";

export function FormGrid({ title, children }: { title?: string; children: ReactNode }) {
  if (!title) return <div className={styles.grid}>{children}</div>;
  return <div className={styles.group}><Label>{title}</Label><div className={styles.grid}>{children}</div></div>;
}
