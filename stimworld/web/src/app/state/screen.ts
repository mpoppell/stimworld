/* screen (state)
   For: knowing whether this is a phone, for the few places that work differently there.
   Remember: when only the look changes, use a media query at 599px in the styles instead. */
import { useSyncExternalStore } from "react";

const phone = () => matchMedia("(max-width: 599px)");
export function useIsPhone(): boolean {
  return useSyncExternalStore((draw) => {
    const query = phone();
    query.addEventListener("change", draw);
    return () => query.removeEventListener("change", draw);
  }, () => phone().matches);
}
