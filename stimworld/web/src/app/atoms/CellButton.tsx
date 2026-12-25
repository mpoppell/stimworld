/* CellButton (atom)
   For: a name or a number in a table's cell that opens something.
   Remember: a long name is cut short, so `title` should say it whole. */
import type { ReactNode } from "react";
import styles from "./CellButton.module.css";

export type CellButtonProps = {
  title: string;
  onClick: () => void;
  children: ReactNode;
  /** "plain": reads as the cell's text and fills the cell, for a value that opens something to change it. */
  kind?: "link" | "plain";
};

export function CellButton({ title, onClick, children, kind = "link" }: CellButtonProps) {
  if (kind === "plain") return <button type="button" className={`${styles.button} ${styles.plain}`} title={title} aria-label={title} onClick={onClick}><span>{children}</span></button>;
  return <button type="button" className={styles.button} title={title} onClick={onClick}>{children}</button>;
}
