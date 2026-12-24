/* Swatch (atom)
   For: a round dab of colour that opens the colour picker.
   Remember: onPick hears once, when the picker closes, not for every colour passed over on the way. */
import { useEffect, useRef } from "react";
import styles from "./Swatch.module.css";

export type SwatchProps = { label: string; colour: string; onPick: (colour: string) => void };

export function Swatch({ label, colour, onPick }: SwatchProps) {
  const box = useRef<HTMLInputElement>(null), pick = useRef(onPick);
  useEffect(() => { pick.current = onPick; });
  useEffect(() => { box.current!.value = colour; }, [colour]);
  useEffect(() => {  // the browser's own "change". React's is every colour on the way
    const input = box.current!, done = () => pick.current(input.value);
    input.addEventListener("change", done);
    return () => input.removeEventListener("change", done);
  }, []);
  return <input ref={box} type="color" className={styles.swatch} defaultValue={colour} aria-label={label} />;
}
