/** Made-up data for the bigger components, which read the shared data themselves. Set before the gallery draws. */
import { addDays } from "../app/state/dates";
import type { AgendaEvent, Item, State, Stream, Thing } from "../app/state/types";

const now = new Date();
const two = (n: number) => String(n).padStart(2, "0");
const today = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
/** So many minutes from now, but always today, so the schedule looks the same late at night. */
const at = (minutes: number) => new Date(Math.min(Math.max(+now + minutes * 60_000, +new Date(`${today}T00:00:00`)), +new Date(`${today}T23:59:00`))).toISOString();

export const streams: Stream[] = [
  { id: 1, key: "home", name: "House", context: "home", color: "var(--sw-home)", sort_order: 1, archived: 0, todo_entity: "todo.house" },
  { id: 2, key: "work", name: "Website", context: "work", color: "var(--sw-work)", sort_order: 2, archived: 0, todo_entity: null },
];

const item = (id: number, title: string, more: Partial<Item> = {}): Item => ({
  id, key: `sample-${id}`, source: "stimworld", kind: "task", title, description: "", link: null, link_app: null, syncs: [], syncing: false,
  todo_entity: null, status: "open", completed_at: null, completed_by: null, created_at: at(-600), updated_at: at(-60),
  streams: [1], primary_stream_id: 1, contexts: ["home"], importance: "normal", planned_day: null, planned_week: null, planned_time: null,
  due: null, remind_at: null, estimate: null, source_estimate: null, source_estimate_from: null, weight: null, today: true, overdue: false,
  carried: 0, seconds: 0, seconds_today: 0, focus: false, in_progress: false, waiting: false, watching: false, ongoing: false,
  email_from: null, email_received: null, source_status: null, source_score: null, source_score_field: null, source_rank: null,
  source_fields: {}, source_projects: [], source_notes: [], source_depends_on: [], source_needed_for: [], source_updated_at: null,
  thing_id: null, connections: [], subtask_progress: null, to_get: [], all_got: false, ...more,
});

export const tasks: Item[] = [
  item(1, "Paint the fence", { focus: true, importance: "high", estimate: 45 }),
  item(2, "Order the paint", { due: addDays(today, 1), carried: 2 }),
  item(3, "Send the plans to Sam", { waiting: true }),
  item(4, "Measure the gate", { status: "done", completed_at: at(-30) }),
];

const event = (id: string, title: string, start: string, end: string, more: Partial<AgendaEvent> = {}): AgendaEvent => ({
  id, calendar: "calendar.home", context: "home", title, all_day: false, location: null, join: null, link: "", link_app: "Google Calendar",
  start, end, series: "", meeting: null, series_meeting: null, ...more,
});

const thing = (id: number, name: string, kind: string, more: Partial<Thing> = {}): Thing => ({
  id, name, kind, status: "owned", parent_id: null, sort_order: id, details: {}, airtable_id: null, updated_at: at(-60), ...more,
});

export const things: Thing[] = [
  thing(1, "Kitchen", "room"),
  thing(2, "Drill", "thing", { parent_id: 1, details: { supplier: "Hardware shop", cost: "120" } }),
  thing(3, "Fern", "plant", { parent_id: 1, status: "wishlist", details: { botanical_name: "Nephrolepis exaltata" } }),
];

export const sample: State = {
  version: "gallery", change: 1, now: now.toISOString(), today, connected: true,
  context: { context: "both", label: "Both", manual: false, reason: "", auto: "both", auto_reason: "" },
  streams, items: tasks, undo: null,
  viewer: { level: "everything", user_id: "u-you", name: "You" },
  accounts: [{ user_id: "u-you", name: "You", level: "everything" }, { user_id: "u-sam", name: "Sam", level: "assigned" }, { user_id: "u-new", name: "Guest", level: "nothing" }],
  timer: { status: "idle", phase: null, mode: null },
  settings: {
    calendars: { "calendar.home": "home" }, working_days: [0, 1, 2, 3, 4, 5, 6], work_start: "09:00", work_end: "17:00", wfh_context: "both",
    presence_entity: "", work_zone_name: "Office", holiday_calendar: "", notify_targets: ["notify.mobile_app_phone"], notify_pomodoro: true, notify_reminders: false,
    pomodoro: { focus: 25, short_break: 5, long_break: 15, rounds: 4, auto_start_breaks: true, auto_start_focus: false },
    default_stream: { home: "home", work: "work" }, email_stream: { gmail: "home", outlook: "work" }, email_done_archive: true, gmail_bridge_url: "",
  },
  todo_status: { "todo.house": { ok: true } }, email_status: {}, asana_status: {},
  agenda: {
    day: today, first: addDays(today, -7), last: addDays(today, 14), status: {},
    events: [
      event("a", "Bin day", today, addDays(today, 1), { all_day: true, days: 1 }),
      event("b", "Tea with Sam", at(-15), at(30), { location: "Kitchen" }),
      event("c", "Garden plans", at(60), at(90), { join: "https://example.com/meet", link: "https://example.com/event" }),
    ],
  },
  setup: { phone: true, lists: false, gmail: false, asana: false, pomodoro: true, dismissed: false },
  register: { things, ties: [{ id: 1, kind: "lent_to", from_id: 2, to_id: 1 }], fields: [], labels: {}, views: [], files: [], files_ready: false },
  rules: [],
};
