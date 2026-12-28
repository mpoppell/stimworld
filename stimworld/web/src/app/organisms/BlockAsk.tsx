/* BlockAsk (organism)
   For: on Today, the question a time block asks when its time comes (Start · Skip), or the next block offered early after you finish one (Start now · Wait).
   Remember: the answer goes back through onAnswer; the phone asks the same question, and either answer counts. */
import { Button } from "../atoms/Button";
import styles from "./BlockAsk.module.css";

export type BlockAnswer = "start" | "skip" | "now" | "wait";
export type BlockAskProps = { kind: "ask" | "offer"; title: string; at?: string | null; onAnswer?: (answer: BlockAnswer) => void };

function clock(at: string): string {
  const [h, m] = at.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

export function BlockAsk({ kind, title, at, onAnswer }: BlockAskProps) {
  const ask = kind === "ask";
  return (
    <section className={styles.card} aria-label="Time block">
      <p className={styles.text}>{ask ? <><b>{title}</b> starts now.</> : <>Next: <b>{title}</b>{at ? ` at ${clock(at)}` : ""}.</>}</p>
      <div className={styles.answers}>
        <Button kind="text" onClick={() => onAnswer?.(ask ? "skip" : "wait")}>{ask ? "Skip" : "Wait"}</Button>
        <Button kind="tonal" onClick={() => onAnswer?.(ask ? "start" : "now")}>{ask ? "Start" : "Start now"}</Button>
      </div>
    </section>
  );
}
