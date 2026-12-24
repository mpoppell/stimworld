/* Popover (molecule)
   For: a small panel that opens under the button that was pressed, for a few settings about it.
   Remember: it closes when they press Escape or anywhere else. Put its contents in PopoverParts. */
import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import styles from "./Popover.module.css";

export type PopoverProps = {
  label: string;
  /** Where the button is: its getBoundingClientRect(). */
  at: Pick<DOMRect, "left" | "bottom">;
  onClose: () => void;
  children: ReactNode;
};
const WIDTH = 320, EDGE = 8, LEAST = 120;

export function Popover({ label, at, onClose, children }: PopoverProps) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const before = document.activeElement as HTMLElement | null, panel = box.current!;
    panel.focus({ preventScroll: true });
    return () => { if (panel.contains(document.activeElement)) before?.focus({ preventScroll: true }); };
  }, []);
  useEffect(() => {
    const press = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) onClose(); };
    document.addEventListener("pointerdown", press, true);
    return () => document.removeEventListener("pointerdown", press, true);
  }, [onClose]);
  const width = Math.min(WIDTH, innerWidth - 2 * EDGE), top = Math.min(at.bottom + 4, innerHeight - LEAST);
  return (
    <div ref={box} className={styles.popover} role="dialog" aria-label={label} tabIndex={-1}
      style={{ width, top, left: Math.max(EDGE, Math.min(at.left, innerWidth - width - EDGE)), maxHeight: innerHeight - top - 12 }}
      onKeyDown={(e) => {
        if (e.key === "Escape") { e.stopPropagation(); onClose(); }
        // Enter in a field may have closed this and gone back to the button, which would then be pressed and open it again
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) e.preventDefault();
      }}>
      {children}
    </div>
  );
}
