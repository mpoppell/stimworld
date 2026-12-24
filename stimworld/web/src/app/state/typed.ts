/* typed (state)
   For: a box being typed in: it keeps what's typed while they're in it, and says so once when they leave it or press Enter.
   Remember: make onDone return the promise of the change. What's typed shows until that's done, and stays if it failed, so leaving the box again tries again. */
import { useRef, useState } from "react";

type Typed = { shown: string; type: (text: string) => void; /** Type and say so at once, such as for a date that was picked. */ pick: (text: string) => void; done: () => void };

export function useTyped(value: string, onDone?: (text: string) => unknown): Typed {
  const [typed, setTyped] = useState<string | null>(null);
  const sending = useRef<string | null>(null);
  const send = (text: string | null) => {
    if (text === null || text === sending.current) return;  // nothing typed, or already on its way
    const change = text === (sending.current ?? value) ? null : onDone?.(text);  // until a save returns, `value` is still the old one
    if (!(change instanceof Promise)) { setTyped(null); return; }
    sending.current = text;
    const settled = () => { if (sending.current === text) sending.current = null; };
    change.then(() => { settled(); setTyped((now) => (now === text ? null : now)); }, settled);
  };
  return { shown: typed ?? value, type: setTyped, pick: (text) => { setTyped(text); send(text); }, done: () => send(typed) };
}

/** Whether a date box holds a whole date, not one still being typed ("0002" on the way to 2026). */
export const isWholeDate = (text: string) => text === "" || text >= "1000";
