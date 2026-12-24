/* Facts (molecule)
   For: the short list of names and values on a card, such as Stream: Projects.
   Remember: leave out what isn't known, instead of showing it empty. */
import styles from "./Facts.module.css";

export function Facts({ rows }: { rows: (readonly [string, string | number])[] }) {
  return <dl className={styles.facts}>{rows.flatMap(([name, value], n) => [<dt key={`${n} name`}>{name}</dt>, <dd key={`${n} value`}>{value}</dd>])}</dl>;
}
