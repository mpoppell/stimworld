/* ConnectionGroup (molecule)
   For: one kind of connection under its name, such as "Subtasks", with a ConnectionRow for each.
   Remember: `after` is for something that belongs to the group but isn't in the list, such as a box to add another. */
import type { ReactNode } from "react";
import { Label } from "../atoms/Label";
import styles from "./ConnectionGroup.module.css";

export function ConnectionGroup({ title, after, children }: { title: string; after?: ReactNode; children: ReactNode }) {
  return <section className={styles.group}><Label small>{title}</Label><ul>{children}</ul>{after}</section>;
}
