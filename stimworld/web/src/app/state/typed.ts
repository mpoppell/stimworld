/* typed (state)
   For: a box being typed in: it keeps what's typed while they're in it, and says so once when they leave it or press Enter.
   Remember: when onDone returns a promise, what was typed shows until that's done. */
import { useState } from "react";
import { useSoon } from "./soon";

export function useTyped(value: string, onDone?: (text: string) => unknown): { shown: string; type: (text: string) => void; done: () => void } {
  const [typed, setTyped] = useState<string | null>(null);
  const [saved, soon] = useSoon(value);
  const done = () => { if (typed !== null && typed !== saved) soon(typed, onDone?.(typed)); setTyped(null); };
  return { shown: typed ?? saved, type: setTyped, done };
}
