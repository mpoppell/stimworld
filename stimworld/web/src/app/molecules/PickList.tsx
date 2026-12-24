/* PickList (molecule)
   For: a list of things to press, one of which gets picked: what a search found, or a few choices.
   Remember: one marked `fresh` makes something new, so it's in the accent colour and goes last. */
import { Icon } from "../atoms/Icon";
import styles from "./PickList.module.css";

export type Pick = { key: string | number; icon: string; text: string; note?: string; fresh?: boolean; onPick: () => void };
export type PickListProps = {
  picks: Pick[];
  label?: string;
  /** What to say when there are none. */
  empty?: string;
  /** Taller rows, for a few choices. */
  roomy?: boolean;
};

export function PickList({ picks, label, empty, roomy }: PickListProps) {
  return (
    <ul className={`${styles.list} ${roomy ? styles.roomy : ""}`} aria-label={label}>
      {picks.map((p) => (
        <li key={p.key}>
          <button type="button" className={`${styles.pick} ${p.fresh ? styles.fresh : ""}`} onClick={p.onPick}>
            <Icon name={p.icon} size={20} /><span className={styles.text}>{p.text}{p.note && <small>{p.note}</small>}</span>
          </button>
        </li>
      ))}
      {!picks.length && empty && <li className={styles.empty}>{empty}</li>}
    </ul>
  );
}
