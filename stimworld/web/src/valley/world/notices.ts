/* notices (world)
   For: the notifications waiting at each building: doses due, supplies running low and alerts at the clinic, a meeting on now at the gazebo.
   Remember: clearing one only tidies the valley (nothing is logged), and is kept in this browser for today. Doses are answered in panels/wellbeing. */
import { DATA } from "./day";
import { gatherNotices } from "./noticeList";

export type { Notice } from "./noticeList";
/** What each building is called on its icon. */
export const NOTICE_PLACE: Record<string, string> = { clinic: "Clinic", plaza: "Gazebo" };

const KEY = "landfall-cleared";
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
let cleared: Set<string> = new Set();
try { const saved = JSON.parse(localStorage.getItem(KEY) || "null"); if (saved && saved.day === today()) cleared = new Set(saved.ids); } catch (e) { /* storage can be missing */ }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ day: today(), ids: [...cleared] })); } catch (e) { /* only for this visit then */ } };

/** Everything waiting, the most pressing first. */
export const notices = () => gatherNotices(DATA, cleared);
export const noticesAt = (place: string) => notices().filter((n) => n.place === place);
/** The buildings with something waiting, in the order they first appear. */
export const noticePlaces = () => [...new Set(notices().map((n) => n.place))];

export function clearNotice(id: string) { cleared.add(id); keep(); }
export function clearNoticesAt(place: string) { noticesAt(place).forEach((n) => cleared.add(n.id)); keep(); }
