/* OutlineLine (tool)
   For: one line of the editor's list: a type, a group of alike models, or one model.
   Remember: a type and a group can open. Give those `open` and `onOpen`. */
import { VerdictDot } from "../../atoms/VerdictDot";
import styles from "./OutlineLine.module.css";

export type OutlineLineProps = {
  kind: "type" | "group" | "item";
  /** What it's called in the address and the tests, such as "homes" or "clinic". */
  id: string;
  name: string; about?: string;
  verdict?: string;
  chosen: boolean;
  open?: boolean;
  onOpen?: () => void;
  onPick: () => void;
};

export function OutlineLine({ kind, id, name, about, verdict, chosen, open, onOpen, onPick }: OutlineLineProps) {
  const line = (
    <button type="button" className={styles.line} {...{ [`data-${kind}`]: id }} aria-current={chosen} onClick={onPick}>
      <VerdictDot verdict={verdict} /><span>{name}{about && <small>{about}</small>}</span>
    </button>
  );
  if (!onOpen) return line;
  return (
    <div className={`${styles.opens} ${styles[kind]}`}>
      <button type="button" className={styles.open} data-exp={id} aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} ${kind === "type" ? "the" : "each"} ${name.toLowerCase()}`} onClick={onOpen}>▶</button>
      {line}
    </div>
  );
}
