/* Card (molecule)
   For: one topic in Settings, folded to its name and a line on how it's set.
   Remember: without onToggle it's always open. Things inside it are spaced for you, so don't add margins. */
import type { ReactNode } from "react";
import { Icon } from "../atoms/Icon";
import styles from "./Card.module.css";

export type CardProps = { id: string; title: string; summary?: string; open?: boolean; onToggle?: () => void; children: ReactNode };

export function Card({ id, title, summary, open = true, onToggle, children }: CardProps) {
  if (!onToggle) return <section id={id} className={styles.card}><h2 className={styles.plain}>{title}</h2><div className={styles.body}>{children}</div></section>;
  return (
    <section id={id} className={styles.card}>
      <button type="button" className={styles.head} aria-expanded={open} aria-controls={`${id}-body`} onClick={onToggle}>
        <span className={styles.title}><h2>{title}</h2>{!open && summary && <small>{summary}</small>}</span>
        <Icon name="expand_more" />
      </button>
      <div id={`${id}-body`} className={styles.body} hidden={!open}>{open && children}</div>
    </section>
  );
}
