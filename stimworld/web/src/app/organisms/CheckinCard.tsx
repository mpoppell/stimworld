/* CheckinCard (organism)
   For: today's check-in: your mood from 1 to 5, then each question with its answers.
   Remember: answers are given back through onMood and onAnswer; the page saves them. Tapping a chosen answer again clears it. */
import { ChipGroup } from "../molecules/ChipGroup";
import type { Health } from "../state/types";
import styles from "./CheckinCard.module.css";

const MOODS = [["1", "Awful"], ["2", "Poor"], ["3", "OK"], ["4", "Good"], ["5", "Great"]];

export type CheckinCardProps = { checkin: Health["checkin"]; onMood?: (mood: number) => void; onAnswer?: (key: string, value: string | null) => void };

export function CheckinCard({ checkin, onMood, onAnswer }: CheckinCardProps) {
  const answered = checkin.questions.filter((q) => q.value).length + (checkin.mood ? 1 : 0);
  return (
    <section className={styles.card}>
      <div className={styles.head}><h3 className={styles.title}>Check-in</h3><span>{`${answered} of ${checkin.questions.length + 1} answered`}</span></div>
      <ChipGroup title="Mood" choices={MOODS.map(([value, text]) => ({ value, text }))} chosen={checkin.mood ? [String(checkin.mood)] : []} onPick={(v) => onMood?.(Number(v))} />
      {checkin.questions.map((q) => (
        <ChipGroup key={q.key} title={q.name} choices={q.choices.map((c) => ({ value: c, text: c }))} chosen={q.value ? [q.value] : []}
          onPick={(v) => onAnswer?.(q.key, v === q.value ? null : v)} />
      ))}
    </section>
  );
}
