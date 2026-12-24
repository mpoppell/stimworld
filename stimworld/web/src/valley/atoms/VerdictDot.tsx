/* VerdictDot (atom)
   For: showing what you've said about a model: it looks right, it needs work, you're not sure, or Claude has dealt with it.
   Remember: grey means you haven't said. The words belong beside it, because the dot is hidden from screen readers. */
import styles from "./VerdictDot.module.css";

export function VerdictDot({ verdict }: { verdict?: string }) {
  return <i className={`${styles.dot} ${(verdict && styles[verdict]) || ""}`} data-verdict={verdict || ""} aria-hidden="true" />;
}
