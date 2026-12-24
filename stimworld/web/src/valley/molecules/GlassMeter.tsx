/* GlassMeter (molecule)
   For: the water you've drunk today towards your goal, with a button to add some.
   Remember: it draws at most 12 glasses, whatever the goal. */
import type { Water } from "../world/types";
import { PanelButton } from "../atoms/PanelButton";
import styles from "./GlassMeter.module.css";

export function GlassMeter({ water: w, onAdd }: { water: Water; onAdd: () => void }) {
  const goal = w.goal || 8, step = w.step || 1;
  const one = step !== 1 ? w.unit : /sses$/.test(w.unit) ? w.unit.slice(0, -2) : /s$/.test(w.unit) ? w.unit.slice(0, -1) : w.unit;
  return (
    <div id="water" className={styles.water}>
      <span className={styles.words}><i aria-hidden="true">💧</i>{`Water ${w.today} of ${goal} ${w.unit}`}</span>
      <span className={styles.glasses} role="meter" aria-label="Water today" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={w.today}>
        {Array.from({ length: Math.min(12, goal) }, (_, k) => <span key={k} className={k < w.today ? styles.full : ""} data-full={k < w.today || undefined} />)}
      </span>
      <PanelButton id="waterAdd" size="tiny" onClick={onAdd}>{`+${step} ${one}`}</PanelButton>
    </div>
  );
}
