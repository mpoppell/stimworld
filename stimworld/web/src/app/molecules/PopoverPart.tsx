/* PopoverPart (molecule)
   For: one part of a Popover, with a line between it and the one above.
   Remember: "row" is for a few buttons side by side. */
import type { ReactNode } from "react";
import { Label } from "../atoms/Label";
import styles from "./PopoverPart.module.css";

export function PopoverPart({ title, row, children }: { title?: string; row?: boolean; children: ReactNode }) {
  return <div className={`${styles.part} ${row ? styles.row : ""}`}>{title && <Label>{title}</Label>}{children}</div>;
}
