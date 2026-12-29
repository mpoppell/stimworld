/* noticeList (world)
   For: working out which notifications are waiting at which building, from your day.
   Remember: it only reads what it's given, so it can be checked on its own; notices.ts gives it your day and what you've cleared. */
import type { Day, Dose } from "./types";

export interface Notice { id: string; place: string; title: string; detail?: string; dose?: Dose }
type Waiting = Pick<Day, "doses" | "supplies" | "alerts" | "doctor" | "meetings">;

/** Everything waiting, the most pressing first: doses, then alerts and low supplies, then meetings. */
export function gatherNotices(d: Waiting, cleared: Set<string>): Notice[] {
  const all: Notice[] = [
    ...d.doses.filter((x) => x.due && !x.taken).map((x) => ({ id: `dose:${x.tracker ?? x.name}:${x.at}`, place: "clinic", title: `${x.name}${x.amount ? " " + x.amount : ""} is due`, detail: x.at, dose: x })),
    ...(d.alerts || []).map((a: any) => ({ id: `alert:${a.name}:${a.text}`, place: "clinic", title: String(a.name), detail: a.text ? String(a.text) : undefined })),
    ...d.supplies.filter((x) => x.low).map((x) => ({ id: `low:${x.name}`, place: "clinic", title: `${x.name} is running low`, detail: `${x.left} of supply left` })),
    ...(d.doctor ? [{ id: `doctor:${d.doctor}`, place: "clinic", title: "See the doctor", detail: `By ${d.doctor}` }] : []),
    ...d.meetings.filter((m) => m.now).map((m) => ({ id: `meet:${m.title}:${m.at}`, place: "plaza", title: `${m.title} is on now`, detail: `${m.at} to ${m.until}` })),
  ];
  return all.filter((n) => !cleared.has(n.id));
}
