/* Guide (molecule)
   For: a window that takes someone through something step by step, such as connecting Gmail.
   Remember: whoever uses it knows which step it's at. `next` can take a while: its button waits until it's done. */
import { type ReactNode, useState } from "react";
import { Button } from "../atoms/Button";
import { Icon } from "../atoms/Icon";
import { Dialog } from "./Dialog";
import styles from "./Guide.module.css";

export type GuideProps = {
  title: string;
  /** Each step's name. */
  steps: string[];
  at: number;
  onBack?: () => void;
  /** The button that goes on. Leave it out when the step has its own. */
  next?: { text: string; run: () => unknown; disabled?: boolean };
  onClose: () => void;
  children: ReactNode;
};

export function Guide({ title, steps, at, onBack, next, onClose, children }: GuideProps) {
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { await next!.run(); } finally { setBusy(false); }
  };
  const top = (
    <ol className={styles.steps} aria-label="Steps">
      {steps.map((name, n) => (
        <li key={name} className={n < at ? styles.done : n === at ? styles.now : ""} aria-current={n === at ? "step" : undefined}>
          <span className={styles.number}>{n < at ? <Icon name="check" size={16} /> : n + 1}</span><span className={styles.name}>{name}</span>
        </li>
      ))}
    </ol>
  );
  const foot = (onBack || next) && (
    <>
      {onBack && <span className={styles.back}><Button kind="text" icon="arrow_back" onClick={onBack}>Back</Button></span>}
      {next && <Button kind="filled" disabled={busy || next.disabled} onClick={go}>{next.text}</Button>}
    </>
  );
  return (
    <Dialog title={title} phone="full" top={top} foot={foot} onClose={onClose}>
      <div key={at} className={styles.step}><h3>{steps[at]}</h3>{children}</div>
    </Dialog>
  );
}
