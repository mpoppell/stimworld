/* HudChip (atom)
   For: one short reading at the top of the screen, such as your supplies.
   Remember: with `href` it's a link back, and has an arrow instead of a dot. */
import type { ReactNode } from "react";
import styles from "./HudChip.module.css";

export type HudChipProps = {
  id?: string;
  /** The colour of its dot. */
  about?: "supplies" | "dose" | "shift";
  href?: string;
  title?: string;
  children: ReactNode;
};

export function HudChip({ id, about, href, title, children }: HudChipProps) {
  if (href) return <a id={id} className={`${styles.chip} ${styles.back}`} href={href} title={title}>{children}</a>;
  return <span id={id} className={styles.chip} title={title}>{about && <i className={styles[about]} />}{children}</span>;
}
