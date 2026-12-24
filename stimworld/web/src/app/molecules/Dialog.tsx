/* Dialog (molecule)
   For: a window over the page with a title, for one short job.
   Remember: it opens when it's drawn, and Escape closes it. Put data-focus on what the cursor should start in.
   Open one with openDialog in state/dialogs, so there's only ever one. */
import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
import { IconButton } from "../atoms/IconButton";
import styles from "./Dialog.module.css";

export type DialogProps = {
  title: string;
  /** A quieter line under the title. */
  subtitle?: string;
  size?: "small" | "normal" | "wide";
  /** On a phone: "low" rises from the bottom, in reach of a thumb, and "full" takes the whole screen. */
  phone?: "low" | "full";
  /** What stays in sight under the title while the rest scrolls. */
  top?: ReactNode;
  /** The buttons along the bottom. */
  foot?: ReactNode;
  onClose: () => void;
  children: ReactNode;
};

export function Dialog({ title, subtitle, size = "normal", phone = "low", top, foot, onClose, children }: DialogProps) {
  const id = useId(), box = useRef<HTMLDialogElement>(null), open = useRef(false);
  useLayoutEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    open.current = true;
    dialog.querySelector<HTMLElement>("[data-focus]")?.focus();
    return () => { open.current = false; dialog.close(); };  // gives the cursor back to where it was
  }, []);
  return (
    <dialog ref={box} className={`${styles.dialog} ${styles[size] ?? ""} ${styles[phone]}`} aria-labelledby={id}
      onClose={(e) => { if (open.current && e.target === box.current) onClose(); }}>
      <div className={styles.head}>
        {size === "small" && <span className={styles.grab} aria-hidden="true" />}
        <h2 id={id}>{title}{subtitle && <small>{subtitle}</small>}</h2>
        <IconButton icon="close" label="Close" onClick={onClose} />
      </div>
      {top}
      <div className={styles.body}>{children}</div>
      {foot && <div className={styles.foot}><span className={styles.space} />{foot}</div>}
    </dialog>
  );
}
