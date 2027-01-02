/* MedicineCard (organism)
   For: one medicine, all in one place: its dose and when, today's doses, how much is left, when it runs out, when the pharmacy can give you more, when you'll need a new script and when to see your doctor.
   Remember: the dates come from Wellbeing's supply and script records. The buttons are given as options, so the page decides what they do. */
import { Button } from "../atoms/Button";
import { Icon } from "../atoms/Icon";
import { Tag } from "../atoms/Tag";
import { FactList } from "../molecules/FactList";
import { dateText, pickupText, supplyTone, timeText } from "../state/health";
import { todayIso } from "../state/dates";
import type { DoseToday, Medicine } from "../state/types";
import styles from "./MedicineCard.module.css";

export type MedicineCardProps = { medicine: Medicine; doses: DoseToday[]; onLog?: () => void; onRefill?: () => void; onOpen?: () => void };

const plural = (word: string, n: number) => (n === 1 ? word : `${word}s`);

export function MedicineCard({ medicine: m, doses, onLog, onRefill, onOpen }: MedicineCardProps) {
  const tone = supplyTone(m.days_left);
  const facts = [
    { name: "Left", value: m.left == null ? "Not tracked" : `${m.left} ${plural(m.counted_as, m.left)}${m.runs_out ? `, runs out around ${dateText(m.runs_out)}` : ""}` },
    ...(m.pickup_from ? [{ name: "Next from the pharmacy", value: pickupText(m.pickup_from, todayIso()) }] : []),
    ...(m.script_by ? [{ name: "New script by", value: dateText(m.script_by) }] : []),
    ...(m.doctor_by ? [{ name: "See your doctor by", value: dateText(m.doctor_by) }] : []),
  ];
  return (
    <section className={styles.card}>
      <div className={styles.head}>
        <Icon name="medication" />
        <button type="button" className={styles.name} onClick={onOpen}>{m.name}<span>{m.strength}</span></button>
        {m.days_left != null && tone !== "calm" && <Tag tone={tone}>{`${m.days_left} ${plural("day", m.days_left)} left`}</Tag>}
      </div>
      <p className={styles.schedule}>{m.schedule}</p>
      {doses.length > 0 && (
        <div className={styles.doses} role="group" aria-label={`${m.name} today`}>
          {doses.map((d) => (
            <span key={d.id} className={`${styles.dose} ${styles[d.status]}`}>
              {d.status === "taken" ? <><Icon name="check" size={18} />{`${d.amount} · ${timeText(d.taken_at)}`}</> : `${d.amount} at ${d.time}`}
            </span>
          ))}
        </div>
      )}
      <FactList facts={facts} />
      <div className={styles.buttons}>
        {onLog && <Button kind="tonal" icon="add" onClick={onLog}>Log a dose</Button>}
        {onRefill && <Button kind="text" icon="prescriptions" onClick={onRefill}>Refill</Button>}
      </div>
    </section>
  );
}
