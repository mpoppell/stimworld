/* SectionTitle (atom)
   For: the small coloured heading over a list or a part of a page, with an optional small button beside it (such as a +).
   Remember: it brings its own space above and below, to line up with a list. In a card, use `inCard`, which lines up with the card.
   The button beside it doesn't make the heading any taller. */
import type { ReactNode } from "react";
import styles from "./SectionTitle.module.css";

export function SectionTitle({ inCard, action, children }: { inCard?: boolean; /** A small button beside the words. */ action?: ReactNode; children: ReactNode }) {
  const title = <h3 className={`${styles.title} ${inCard ? styles.inCard : ""}`}>{children}</h3>;
  if (!action) return title;
  return <div className={`${styles.row} ${inCard ? styles.inCard : ""}`}>{title}<span className={styles.action}>{action}</span></div>;
}
