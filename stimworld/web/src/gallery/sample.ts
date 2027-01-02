/** Made-up data for the bigger components, which read the shared data themselves. Set before the gallery draws. */
import { addDays } from "../app/state/dates";
import type { AgendaEvent, Health, Item, MedicineDetails, State, Stream, Thing } from "../app/state/types";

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
    pomodoro: { focus: 25, short_break: 5, long_break: 15, rounds: 4, auto_start_breaks: true, auto_start_focus: false, pause_for_meetings: true },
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
  register: { things, ties: [{ id: 1, kind: "lent_to", from_id: 2, to_id: 1 }], fields: [], labels: {}, files: [], files_ready: false },
  rules: [],
};

/** Made-up Health data: two weeks of nights (newest first), three medicines and today's doses. */
const nightOf = (daysAgo: number, bed: number, asleep: number, wake: number) => {
  const morning = addDays(today, -daysAgo), evening = addDays(today, -daysAgo - 1);
  const start = new Date(`${evening}T00:00:00`); start.setMinutes(bed);
  const end = new Date(`${morning}T00:00:00`); end.setMinutes(wake);
  return { night: morning, start: start.toISOString(), end: end.toISOString(), asleep_min: asleep, in_bed_min: asleep + 14, source: "home_assistant" as const };
};
const SLEEP = [[1385, 449, 389], [1360, 501, 405], [1410, 432, 400], [1395, 468, 420], [1440, 380, 384], [1350, 487, 400],
  [1375, 470, 410], [1420, 415, 400], [1390, 455, 405], [1365, 492, 420], [1400, 440, 400], [1380, 460, 405], [1430, 405, 400], [1370, 478, 410]];
const schedule = (times: string[], more: Partial<MedicineDetails["schedule"]> = {}): MedicineDetails["schedule"] => ({
  enabled: times.length > 0, mode: "times", times, amounts: {}, days: { mode: "daily", weekdays: [0, 1, 2, 3, 4, 5, 6], every: 2 },
  after: [], max_per_day: 3, wake_after: 0, latest_time: null, early_window: 180, only_when: null,
  nag: "firmly", nag_every: 10, nag_repeats: 6, hard_to_miss: false, hard_after: 3, alarm_sound: true, announce: false,
  linked_entity: null, linked_time_entity: null, ...more,
});
const supply = (more: Partial<MedicineDetails["supply"]> = {}): MedicineDetails["supply"] => ({
  enabled: true, count: 30, count_at: at(-60 * 24 * 22), per_day: 1, pack: 30, last_refill: addDays(today, -22), supplied: 30,
  history: [{ day: addDays(today, -52), quantity: 30 }, { day: addDays(today, -22), quantity: 30 }], refill_gap: 20,
  repeats: 2, prescribed: addDays(today, -82), script_repeats: 5, expires: addDays(today, 283), warn_low: 10, warn_script: 21, ...more,
});
const details = (dose: number, unit: string, counted_as: string, s: MedicineDetails["schedule"], sup: MedicineDetails["supply"]): MedicineDetails =>
  ({ dose, unit, counted_as, quantity: 1, group: "Meds/Supplements", notes: "", schedule: s, supply: sup });
export const health: Health = {
  owner: "stimworld",
  settings: { devices: ["mobile_app_s26u"], speakers: [], tts_entity: null, announce_only_home: true, quiet: { enabled: true, start: "22:00", end: "07:00" }, snooze_minutes: 15, group_doses: true, swipe_away: false, undo: true,
    paused_until: null, sleep_goal: 8, checkins: { enabled: true, times: ["09:00", "20:00"], nag: "once" },
    hydration: { enabled: false, every: 120, start: "09:00", end: "21:00" }, wake: { earliest: "04:00", fallback: "10:00" } },
  sleep: { goal_min: 480, nights: SLEEP.map(([bed, asleep, wake], i) => nightOf(i, bed, asleep, wake)), usual_bed: "10:55pm", usual_up: "6:40am" },
  medicines: [
    { id: 1, name: "Morning tablet", strength: "50 mg", schedule: "8am every day", left: 8, counted_as: "tablet", runs_out: addDays(today, 8), script_by: addDays(today, 20), doctor_by: addDays(today, 55), pickup_from: addDays(today, -2), days_left: 8,
      details: details(50, "mg", "tablet", schedule(["08:00"], { latest_time: "12:00", hard_to_miss: true }), supply()) },
    { id: 2, name: "Allergy pill", strength: "180 mg", schedule: "When you need it", left: 26, counted_as: "pill", runs_out: null, script_by: null, doctor_by: null, pickup_from: null, days_left: null,
      details: details(180, "mg", "pill", schedule([], { only_when: { entity_id: "sensor.pollen", at_least: 3 } }), supply({ enabled: false, count: 26, history: [], repeats: null, prescribed: null, script_repeats: null, expires: null })) },
    { id: 3, name: "Evening tablet", strength: "100 mcg", schedule: "9pm every day", left: 3, counted_as: "tablet", runs_out: addDays(today, 3), script_by: addDays(today, 3), doctor_by: addDays(today, 30), pickup_from: addDays(today, 4), days_left: 3,
      details: details(100, "mcg", "tablet", schedule(["21:00"], { nag: "gently" }), supply({ repeats: 0, count: 26, script_repeats: 2 })) },
  ],
  doses: [
    { id: 11, medicine_id: 1, time: "8:00am", amount: "1 tablet", status: "taken", taken_at: at(-120) },
    { id: 12, medicine_id: 3, time: "9:00pm", amount: "1 tablet", status: "later", taken_at: null },
  ],
  records: [
    { id: 21, kind: "visit", title: "Check-up and new script", status: null, start_day: null, end_day: null, due_day: addDays(today, 12), who: "GP", region: null, notes: "" },
    { id: 22, kind: "ask", title: "Ask about the afternoon slump", status: "open", start_day: null, end_day: null, due_day: null, who: "GP", region: null, notes: "" },
    { id: 23, kind: "issue", title: "Hay fever", status: "managed", start_day: "2019-09-01", end_day: null, due_day: null, who: null, region: "Whole body", notes: "Worse in spring." },
    { id: 24, kind: "issue", title: "Sore knee", status: "active", start_day: addDays(today, -40), end_day: null, due_day: null, who: "Physio", region: "Left knee", notes: "" },
    { id: 25, kind: "allergy", title: "Penicillin", status: "active", start_day: null, end_day: null, due_day: null, who: null, region: null, notes: "Rash" },
    { id: 26, kind: "vaccination", title: "Flu", status: null, start_day: addDays(today, -70), end_day: null, due_day: addDays(today, 295), who: "Pharmacist", region: null, notes: "" },
    { id: 27, kind: "test", title: "Vitamin D", status: null, start_day: addDays(today, -30), end_day: null, due_day: null, who: "GP", region: null, notes: "62 nmol/L" },
  ],
  checkin: { questions: [
    { key: "mood", name: "Mood", choices: ["Awful", "Very bad", "Bad", "Poor", "Meh", "Okay", "Fine", "Good", "Very good", "Great"], chosen: ["Good"], many: false },
    { key: "emotions", name: "Emotions", choices: ["Happy", "Calm", "Grateful", "Motivated", "Anxious", "Irritable", "Sad", "Tired"], chosen: ["Calm", "Tired"], many: true },
    { key: "energy", name: "Energy", choices: ["Exhausted", "Drained", "Very low", "Low", "Flat", "Okay", "Fair", "Good", "High", "Buzzing"], chosen: [], many: false },
  ] },
  history: [0, 1, 2].map((d) => ({ day: addDays(today, -d), mood: ["Good", "OK", "Good"][d], entries: [
    { time: "8:02am", name: "Morning tablet", value: "1 tablet" }, { time: "9:00am", name: "Mood", value: ["Good", "OK", "Good"][d] },
    { time: "9:00am", name: "Headache", value: ["None", "Mild", "None"][d] }] })),
};
sample.health = health;
