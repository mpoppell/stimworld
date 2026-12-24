/* CellButton (atom)
   For: a name or a number in a table's cell that opens something.
   Remember: a long name is cut short, so `title` should say it whole. */
import type { ReactNode } from "react";
import styles from "./CellButton.module.css";

export type CellButtonProps = { title: string; onClick: () => void; children: ReactNode };

export function CellButton({ title, onClick, children }: CellButtonProps) {
  return <button type="button" className={styles.button} title={title} onClick={onClick}>{children}</button>;
}
