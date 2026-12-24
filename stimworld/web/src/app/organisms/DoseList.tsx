/* DoseList (organism)
   For: today's doses across every medicine, in time order: what's taken, what's due, what's later, with a Taken button for each one still to take.
   Remember: onTaken is given by the page; the list only shows and asks. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Icon } from "../atoms/Icon";
import { timeText } from "../state/health";
import type { DoseToday, Medicine } from "../state/types";
import styles from "./DoseList.module.css";

export type DoseListProps = { doses: DoseToday[]; medicines: Medicine[]; onTaken?: (dose: DoseToday) => void };

export function DoseList({ doses, medicines, onTaken }: DoseListProps) {
  const name = (id: number) => medicines.find((m) => m.id === id)?.name ?? "Medicine";
  if (!doses.length) return <section className={styles.list}><h3 className={styles.title}>Doses today</h3><Help>No doses planned today.</Help></section>;
  return (
    <section className={styles.list}>
      <h3 className={styles.title}>Doses today</h3>
      <ul>
        {doses.map((d) => (
          <li key={d.id} className={styles.row}>
            <span className={`${styles.mark} ${styles[d.status]}`}><Icon name={d.status === "taken" ? "check_circle_fill" : "radio_button_unchecked"} size={20} /></span>
            <span className={styles.what}><strong>{name(d.medicine_id)}</strong><small>{d.status === "taken" ? `${d.amount}, taken ${timeText(d.taken_at)}` : `${d.amount} at ${d.time}${d.status === "due" ? ", due now" : ""}`}</small></span>
            {d.status !== "taken" && onTaken && <Button kind={d.status === "due" ? "filled" : "outlined"} size="small" onClick={() => onTaken(d)}>Taken</Button>}
          </li>
        ))}
      </ul>
    </section>
  );
}
