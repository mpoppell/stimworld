/* HowTo (molecule)
   For: numbered things to do somewhere else, such as in Google or Asana.
   Remember: put what they'll see on the other screen in <b>. `from` carries on the numbers after a break. */
import type { ReactNode } from "react";
import styles from "./HowTo.module.css";

export function HowTo({ from = 1, steps }: { from?: number; steps: ReactNode[] }) {
  return <ol className={styles.steps} start={from}>{steps.map((step, n) => <li key={n}>{step}</li>)}</ol>;
}
