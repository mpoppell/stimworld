/* Toast (molecule)
   For: the short message at the bottom of the screen, with at most one button.
   Remember: to show one, call toast() from state/toast. This only draws it. It stays on the page while hidden, so screen readers notice changes. */
import { Button } from "../atoms/Button";
import styles from "./Toast.module.css";

export type ToastProps = { text: string; shown: boolean; error?: boolean; button?: string; onButton?: () => void };

export function Toast({ text, shown, error = false, button, onButton }: ToastProps) {
  return (
    <div role="status" aria-live="polite" className={[styles.toast, shown && styles.shown, error && styles.error].filter(Boolean).join(" ")}>
      <span className={styles.text}>{text}</span>
      {button && <Button kind={error ? "onError" : "inverse"} onClick={onButton}>{button}</Button>}
    </div>
  );
}
