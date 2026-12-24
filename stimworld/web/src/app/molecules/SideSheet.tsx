/* SideSheet (molecule)
   For: the panel that opens at the right for one task or thing. On a phone it rises from the bottom instead.
   Remember: on a phone, dragging its top makes it `full`, smaller, or closes it, and typing in it makes it full. */
import { type PointerEvent, type ReactNode, useLayoutEffect, useRef } from "react";
import { IconButton } from "../atoms/IconButton";
import { isPhone } from "../state/screen";
import styles from "./SideSheet.module.css";

const UP = -50, DOWN = 90, SHORTEST = 120;  // how far a pull has to go, in pixels

export type SideSheetProps = {
  title: string;
  /** Which task or thing it shows. A new one starts at the top. */
  of: string;
  /** Buttons beside the title. */
  actions?: ReactNode;
  full: boolean;
  onFull: (full: boolean) => void;
  onClose: () => void;
  children: ReactNode;
};

export function SideSheet({ title, of, actions, full, onFull, onClose, children }: SideSheetProps) {
  const box = useRef<HTMLElement>(null);
  useLayoutEffect(() => { box.current!.scrollTop = 0; }, [of]);
  useLayoutEffect(() => {  // the page beside it makes room
    document.body.classList.add("sheet-open");
    return () => document.body.classList.remove("sheet-open");
  }, []);

  const pull = (e: PointerEvent) => {
    if (!isPhone() || (e.target as Element).closest("button, a")) return;
    const sheet = box.current!, from = e.clientY, height = sheet.getBoundingClientRect().height;
    sheet.style.transition = "none";
    const move = (ev: globalThis.PointerEvent) => {
      sheet.style.height = `${Math.max(SHORTEST, Math.min(innerHeight, height - (ev.clientY - from)))}px`;
    };
    const up = (ev: globalThis.PointerEvent) => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      sheet.style.transition = sheet.style.height = "";
      const by = ev.clientY - from;
      if (by < UP) onFull(true);
      else if (by > DOWN && full && by < height * 0.6) onFull(false);
      else if (by > DOWN) onClose();
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  };
  return (
    <>
      <aside ref={box} id="panel" className={`${styles.sheet} ${full ? styles.full : ""}`} aria-label={title}
        onFocus={(e) => { if (isPhone() && e.target.matches("input:not([type=checkbox]), textarea, select")) onFull(true); }}>
        <div className={styles.head} onPointerDown={pull}>
          <span className={styles.grab} aria-hidden="true" />
          <h2>{title}</h2>
          {actions}
          <IconButton icon="close" label="Close (Esc)" onClick={onClose} />
        </div>
        {children}
      </aside>
      <div className={styles.scrim} onClick={onClose} />
    </>
  );
}
