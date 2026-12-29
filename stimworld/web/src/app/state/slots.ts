/* slots (state)
   For: the time a task gets when it's dropped between two rows of the Schedule's List: straight after the row above, or ending as the row below starts.
   Remember: rows are minutes from midnight, in order. Never earlier than `earliest` (now on today, 9:00 another day), and always on a round five minutes. */

export type SlotRow = { start: number; end: number };

const up5 = (m: number) => Math.ceil(m / 5) * 5;

/** The start for a task of `length` minutes dropped into gap `index` (0 is before the first row). */
export function slotTime(rows: SlotRow[], index: number, length: number, earliest: number): number {
  const above = rows[index - 1], below = rows[index];
  const at = above ? above.end : below ? below.start - length : earliest;
  return up5(Math.max(at, earliest));
}

/** Which gap of a list the pointer is over: the number of rows whose middle is above it. */
export function slotIndex(rows: HTMLElement[], y: number): number {
  return rows.filter((r) => { const b = r.getBoundingClientRect(); return b.top + b.height / 2 < y; }).length;
}

/** In a list of schedule rows (li with data-start and data-end in minutes): the time a drop at y gives, and where its line goes. */
export function slotUnder(zone: HTMLElement, y: number, length: number): { minute: number; top: number } {
  const rows = [...zone.querySelectorAll<HTMLElement>("li[data-start]")];
  const index = slotIndex(rows, y), times = rows.map((r) => ({ start: Number(r.dataset.start), end: Number(r.dataset.end) }));
  const minute = slotTime(times, index, length, Number(zone.dataset.earliest) || 0);
  const top = index > 0 ? rows[index - 1].getBoundingClientRect().bottom : rows[0] ? rows[0].getBoundingClientRect().top : zone.getBoundingClientRect().top;
  return { minute, top };
}
