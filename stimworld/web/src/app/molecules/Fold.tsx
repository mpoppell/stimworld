/* Fold (molecule)
   For: details that stay folded away under their title until someone opens them.
   Remember: `hint` says what's inside while it's shut. Whoever uses it remembers whether it's open. */
import type { ReactNode } from "react";
import { Icon } from "../atoms/Icon";
import styles from "./Fold.module.css";

export type FoldProps = { title: string; hint?: string; open: boolean; onToggle: (open: boolean) => void; children: ReactNode };

export function Fold({ title, hint, open, onToggle, children }: FoldProps) {
  return (
    <details className={styles.fold} open={open} onToggle={(e) => { if (e.currentTarget.open !== open) onToggle(e.currentTarget.open); }}>
      <summary><Icon name="expand_more" size={20} /><span>{title}</span>{hint && <small>{hint}</small>}</summary>
      <div className={styles.inside}>{children}</div>
    </details>
  );
}
