/* Note (atom)
   For: a boxed line worth stopping for: how something went, or what to watch out for.
   Remember: for a passing message use toast, and for a quiet explanation use Help. */
import type { ReactNode } from "react";
import { Icon } from "./Icon";
import styles from "./Note.module.css";

export type NoteProps = { kind?: "tip" | "ok" | "error"; children: ReactNode };
const ICONS = { tip: "help", ok: "check_circle_fill", error: "error" };

export function Note({ kind = "tip", children }: NoteProps) {
  return <p className={`${styles.note} ${styles[kind] ?? ""}`} role={kind === "error" ? "alert" : undefined}><Icon name={ICONS[kind]} size={20} /><span>{children}</span></p>;
}
