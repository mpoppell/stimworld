/* Tag (atom)
   For: a small outlined label, such as an all-day event or a stream.
   Remember: it's only for reading, or for following a link. For something to choose, use Chip. */
import type { ReactNode } from "react";
import { safeHref } from "../state/links";
import { Dot } from "./Dot";
import styles from "./Tag.module.css";

export type TagProps = {
  children: ReactNode;
  /** A quieter word or two after the label. */
  note?: string;
  /** A dot in a stream's colour, or in Home's or Work's. */
  colour?: string;
  context?: string;
  title?: string;
  href?: string;
  target?: "_top" | "_blank";
  /** "low" or "urgent" fills it with a warning, such as a medicine running low. */
  tone?: "low" | "urgent";
};

export function Tag({ children, note, colour, context, title, href, target, tone }: TagProps) {
  const inside = <>{(colour || context) && <Dot colour={colour} context={context} />}{children}{note && <small className={styles.note}> {note}</small>}</>;
  if (!href) return <span className={`${styles.tag} ${tone ? styles[tone] : ""}`} title={title}>{inside}</span>;
  return <a className={`${styles.tag} ${styles.link}`} title={title} href={safeHref(href) ?? undefined} target={target} rel="noopener">{inside}</a>;
}
