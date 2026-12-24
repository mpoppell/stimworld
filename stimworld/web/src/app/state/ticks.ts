/* ticks (state)
   For: drawing a component again every so often, for clocks and "in 5 min".
   Remember: put it in the smallest component that shows the time, so the rest isn't drawn again. */
import { useEffect, useReducer } from "react";

export function useEvery(ms: number): void {
  const [, draw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const timer = setInterval(draw, ms);
    return () => clearInterval(timer);
  }, [ms]);
}
