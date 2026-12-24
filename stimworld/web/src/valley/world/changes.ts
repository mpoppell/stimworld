/* changes (world)
   For: telling the panels that something they show has changed.
   Remember: change the data first, then call changed(). A component that reads the valley's data starts with useValley(). */
import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
let version = 0;

/** Say that something the panels show has changed: your day, what's chosen, your notes or your layout. */
export function changed(): void {
  version += 1;
  for (const draw of [...listeners]) draw();
}
function listen(draw: () => void) {
  listeners.add(draw);
  return () => { listeners.delete(draw); };
}
/** Draws the component again after each changed(). */
export const useValley = (): number => useSyncExternalStore(listen, () => version);
