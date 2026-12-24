/* Standing (atom)
   For: a coloured word or two on how a connection is doing.
   Remember: the words are here, so they're the same everywhere. */
import type { Standing as Kind } from "../state/connections";
import styles from "./Standing.module.css";

const WORDS: Record<Kind, string> = { ok: "Connected", bad: "Needs attention", half: "Not on yet", off: "Not set up" };

export function Standing({ kind }: { kind: Kind }) {
  return <span className={`${styles.standing} ${styles[kind] ?? ""}`}>{WORDS[kind]}</span>;
}
