/* CheckinCard (organism)
   For: today's check-in, as Wellbeing asks it: each question with its answers, and today's latest answer chosen.
   Remember: answers are given back through onAnswer with the whole new choice; the page saves them. A rating takes one answer (tap it again to clear), a list of feelings takes any. */
import { ChipGroup } from "../molecules/ChipGroup";
import type { Health, Question } from "../state/types";
import styles from "./CheckinCard.module.css";

export type CheckinCardProps = { checkin: Health["checkin"]; onAnswer?: (key: string, chosen: string[]) => void };

function picked(q: Question, v: string): string[] {
  if (q.many) return q.chosen.includes(v) ? q.chosen.filter((c) => c !== v) : [...q.chosen, v];
  return q.chosen.includes(v) ? [] : [v];
}

export function CheckinCard({ checkin, onAnswer }: CheckinCardProps) {
  const answered = checkin.questions.filter((q) => q.chosen.length).length;
  return (
    <section className={styles.card}>
      <div className={styles.head}><h3 className={styles.title}>Check-in</h3><span>{`${answered} of ${checkin.questions.length} answered`}</span></div>
      {checkin.questions.map((q) => (
        <ChipGroup key={q.key} title={q.name} choices={q.choices.map((c) => ({ value: c, text: c }))} chosen={q.chosen}
          onPick={(v) => onAnswer?.(q.key, picked(q, v))} />
      ))}
    </section>
  );
}
