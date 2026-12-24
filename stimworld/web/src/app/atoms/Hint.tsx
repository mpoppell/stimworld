/* Hint (atom)
   For: what to say where a list is empty.
   Remember: use "drop" only inside a [data-zone], where a task can be dropped. It lights up while one is being dragged. */
import type { ReactNode } from "react";
import styles from "./Hint.module.css";

export type HintProps = {
  kind?: "plain" | "drop";
  /** "card" fits a stream's column, "small" fits a day in Week. */
  size?: "normal" | "card" | "small";
  children: ReactNode;
};

export function Hint({ kind = "plain", size = "normal", children }: HintProps) {
  return <p className={`${styles.hint} ${styles[kind]} ${styles[size]}`} data-hint={kind === "drop" || undefined}>{children}</p>;
}
