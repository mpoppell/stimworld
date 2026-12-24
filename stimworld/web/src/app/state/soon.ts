/* soon (state)
   For: showing a new choice at once, while the server is still being told.
   Remember: give it the promise of the change. When that's done it goes back to showing the real value, so a change that failed undoes itself. */
import { useState } from "react";

/** The value to show, and what to call with a new one and the change it started. */
export function useSoon<T>(value: T): [shown: T, soon: (next: T, change: unknown) => void] {
  const [next, setNext] = useState<{ value: T } | null>(null);
  const soon = (wanted: T, change: unknown) => {
    if (!(change instanceof Promise)) return;
    const mine = { value: wanted }, done = () => setNext((now) => (now === mine ? null : now));
    setNext(mine);
    change.then(done, done);
  };
  return [next ? next.value : value, soon];
}
