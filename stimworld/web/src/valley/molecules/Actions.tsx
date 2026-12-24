/* Actions (molecule)
   For: the row of buttons under something.
   Remember: "close" is for the editor and "joined" for a small note. It wraps when it's full, unless you say `oneLine`. */
import type { ReactNode } from "react";
import styles from "./Actions.module.css";

export type ActionsProps = {
  kind?: "normal" | "close" | "joined";
  /** What the buttons are for, when they're choices of one thing. */
  label?: string;
  oneLine?: boolean;
  /** Lines up a label or some words with the buttons. */
  centred?: boolean;
  children: ReactNode;
};

export function Actions({ kind = "normal", label, oneLine, centred, children }: ActionsProps) {
  return <div className={`${styles.actions} ${styles[kind]} ${oneLine ? styles.oneLine : ""} ${centred ? styles.centred : ""}`} role={label && "group"} aria-label={label}>{children}</div>;
}
