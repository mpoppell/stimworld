/* PageHead (molecule)
   For: the top of a page about a stretch of time: its name, and the buttons that move to another.
   Remember: only one on a page, because it holds the page's main heading. */
import type { ReactNode } from "react";
import styles from "./PageHead.module.css";

export type PageHeadProps = {
  title: string;
  /** A few quieter words, or a Tag, after the title. */
  note?: ReactNode;
  /** A button before the title, to go back. */
  back?: ReactNode;
  /** The buttons on the right. */
  children?: ReactNode;
};

export function PageHead({ title, note, back, children }: PageHeadProps) {
  return (
    <div className={styles.head}>
      <div className={`${styles.title} ${back ? styles.withBack : ""}`}>
        {back}<h2>{title}</h2>{note && <span className={styles.note}>{note}</span>}
      </div>
      <div className={styles.buttons}>{children}</div>
    </div>
  );
}
