/* Count (atom)
   For: how many of something there are, in a small rounded badge.
   Remember: a number means nothing by itself, so `label` says what's counted. */
import styles from "./Count.module.css";

export type CountProps = { n: number; label: string; title?: string; alert?: boolean };

export function Count({ n, label, title, alert }: CountProps) {
  return <span className={`${styles.count} ${alert ? styles.alert : ""}`} role="img" aria-label={label} title={title ?? label}>{n}</span>;
}
