/* screen (state)
   For: knowing whether this is a phone, for the few places that work differently there, and noticing a click elsewhere.
   Remember: when only the look changes, use a media query at 599px in the styles instead. */
import { useEffect, useSyncExternalStore } from "react";

const phone = () => matchMedia("(max-width: 599px)");
export function useIsPhone(): boolean {
  return useSyncExternalStore((draw) => {
    const query = phone();
    query.addEventListener("change", draw);
    return () => query.removeEventListener("change", draw);
  }, () => phone().matches);
}
export const isPhone = () => phone().matches;

/** While `open`, calls `close` when something outside every element marked data-part={part} is clicked. */
export function useClickAway(part: string, open: boolean, close: () => void): void {
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!(e.target as Element).closest(`[data-part="${part}"]`)) close(); };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  });
}
