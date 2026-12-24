/* Field (atom)
   For: the outlined frame around something to type in or choose from, with its name on the edge.
   Remember: you rarely need this one. Use TextField or SelectField, which put the right thing inside it. */
import type { ReactNode } from "react";
import styles from "./Field.module.css";

export type FieldProps = {
  label: ReactNode;
  /** "big" is for a title, "dense" for a toolbar. */
  size?: "normal" | "big" | "dense";
  /** Changed, and waiting to be sent somewhere. */
  pending?: boolean;
  children: ReactNode;
};

export function Field({ label, size = "normal", pending, children }: FieldProps) {
  return <label className={`${styles.field} ${styles[size] ?? ""} ${pending ? styles.pending : ""}`}>{children}<span className={styles.label}>{label}</span></label>;
}
