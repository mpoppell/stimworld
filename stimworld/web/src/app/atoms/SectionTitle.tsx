/* SectionTitle (atom)
   For: the small coloured heading over a list or a part of a page.
   Remember: it brings its own space above and below, to line up with a list. In a card, use `inCard`, which lines up with the card. */
import type { ReactNode } from "react";
import styles from "./SectionTitle.module.css";

export function SectionTitle({ inCard, children }: { inCard?: boolean; children: ReactNode }) {
  return <h3 className={`${styles.title} ${inCard ? styles.inCard : ""}`}>{children}</h3>;
}
