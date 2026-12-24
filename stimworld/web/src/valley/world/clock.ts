/* clock (world)
   For: the time since the valley opened, in seconds, and a count of the frames.
   Remember: only the frame loop changes these. */

export let last = performance.now(), clock = 0, frameNo = 0;
export const setLast = (v: number) => (last = v);
export const setClock = (v: number) => (clock = v);
export const setFrameNo = (v: number) => (frameNo = v);
