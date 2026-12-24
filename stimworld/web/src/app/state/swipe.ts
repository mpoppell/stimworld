/* swipe (state)
   For: telling a sideways swipe across something, such as a day, from a tap or a scroll.
   Remember: tasks have swipes of their own, so one that starts on a task or a button is left alone. */
import type { PointerEvent as Press } from "react";

const FAR_ENOUGH = 60;

/** Put this on onPointerDown. Calls `go` with 1 for a swipe to the left, which asks for what's next, or -1 for the one before. */
export function swipeAcross(e: Press, go: (step: -1 | 1) => void): void {
  if (e.pointerType !== "touch" || (e.target as Element).closest("li[data-id], button, a, input")) return;
  const { clientX: x, clientY: y } = e;
  const end = (up: PointerEvent) => {
    window.removeEventListener("pointerup", end);
    window.removeEventListener("pointercancel", end);
    const across = up.clientX - x;
    if (up.type === "pointerup" && Math.abs(across) >= Math.max(FAR_ENOUGH, Math.abs(up.clientY - y) * 1.5)) go(across < 0 ? 1 : -1);
  };
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
}
