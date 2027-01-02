/* types (state)
   For: the shape of everything the server sends, as in GET api/state.
   Remember: add a field here when the server gains one. Times are ISO text, days are "2026-12-24". */
export type Context = "home" | "work" | "both";
export type Dict<T> = Record<string, T>;

export type Stream = {
  id: number; key: string; name: string; context: Context; color: string; sort_order: number; archived: number; todo_entity: string | null;
};

/** One end of a connection between tasks, things and meetings. */
export type Link = { link: number; origin: string | null; kind: string; other: number; title: string; status: string; planned_day: string | null; due: string | null;
  /** For a meeting, when it is. */
  event?: { title: string; start: string; all_day: boolean; lead_days?: number };
};

/** What another app keeps about a task, and which fields go back to it. */
export type Sync = { app: string; how: string; fields: string[]; what: string };

export type Item = {
  id: number; key: string; source: string; kind: string; title: string; description: string;
  link: string | null; link_app: string | null; syncs: Sync[]; syncing: boolean; todo_entity: string | null;
  status: "open" | "done" | "archived"; completed_at: string | null; completed_by: string | null; created_at: string; updated_at: string;
  /** When it arrived from outside, while it's in the inbox; the day Later brings it back. */
  /** Steps inside it (state/checklist). */
  checklist?: import("./checklist").Step[];
  /** Values of your own fields, by key (state/task-cells). */
  fields?: Dict<string | number>;
  /** How it repeats, for a task made in Stimworld (state/repeat). */
  repeat?: import("./repeat").Repeat | null;
  inbox?: string | null; inbox_after?: string | null;
  streams: number[]; primary_stream_id: number; contexts: Context[]; importance: "critical" | "high" | "normal" | "low";
  planned_day: string | null; planned_week: string | null; planned_time: string | null; due: string | null; remind_at: string | null;
  estimate: number | null; source_estimate: number | null; source_estimate_from: string | null; weight: number | null;
  phone?: boolean; today: boolean; overdue: boolean; carried: number; seconds: number; seconds_today: number;
  focus: boolean; in_progress: boolean; waiting: boolean; watching: boolean; ongoing: boolean;
  email_from: string | null; email_received: string | null;
  source_status: string | null; source_score: number | null; source_score_field: string | null; source_rank: number | null;
  source_fields: Dict<unknown>; source_projects: string[]; source_notes: { name: string; text: string }[];
  source_depends_on: { name: string; assignee?: string | null; here?: unknown; completed?: boolean; unavailable?: boolean }[]; source_needed_for: unknown[]; source_updated_at: string | null;
  thing_id: number | null; connections: Link[]; subtask_progress: { done: number; total: number } | null; to_get: unknown[]; all_got: boolean;
  assigned?: string[]; health?: boolean;  // who it's assigned to, and the Health mark
};

export type AgendaEvent = {
  id: string; calendar: string; context: Context; title: string; all_day: boolean; location: string | null; join: string | null;
  link: string; link_app: string; start: string; end: string; series: string; meeting: number | null; series_meeting: number | null;
  /** How many days an all-day event lasts. */
  days?: number;
};

export type Thing = {
  id: number; kind: string; name: string; parent_id: number | null; sort_order: number; status: string; details: Dict<unknown>;
  airtable_id: string | null; updated_at: string;
  assigned?: string[]; health?: boolean;  // who it's assigned to (only Everything accounts see others), and the Health mark
};

export type Timer = { status: string; phase: string | null; mode: string | null } & Dict<any>;
export type AppStatus = { ok: boolean; at?: string; error?: string | null } & Dict<unknown>;

/** A field someone added: its key never changes, its label can. */
export type OwnField = { key: string; label: string; type: string; choices?: string[] };

export type State = {
  version: string; change: number; now: string; today: string; connected: boolean;
  context: { context: Context; label: string; manual: boolean; reason: string; auto: Context; auto_reason: string } & Dict<unknown>;
  streams: Stream[]; items: Item[]; timer: Timer;
  /** Fields of your own on tasks. */
  task_fields?: OwnField[];
  undo: { label: string; expires_at: string } | null;
  settings: Dict<any>;
  todo_status: Dict<AppStatus>; email_status: Dict<Dict<any>>; asana_status: Dict<any>;
  agenda: { day: string; first: string; last: string; events: AgendaEvent[]; status: Dict<AppStatus> };
  setup: Dict<boolean>;
  register: { things: Thing[]; ties: Dict<any>[]; fields: Dict<any>[]; labels: Dict<any>; files: Dict<any>[]; files_ready: boolean };
  rules: Dict<any>[];
  meeting_asks?: MeetingAsk[];
  block_ask?: { kind: "ask" | "offer"; id: number } | null;
  /** How many timed tasks Move the rest would move now. */
  to_move?: number;
  /** Each stretch of a timer on a task, for the calendar: none while running has an end. Only tasks you can see. */
  worked?: { item_id: number; start: string; end: string | null; seconds?: number; title?: string; contexts?: string[] }[];  // seconds: worked, breaks left out
  /** Each reminded task once, at its first reminder, with when it was done; or one waiting later today. Only tasks you can see. */
  reminders?: { item_id: number; at: string; done: string | null; later: boolean; title?: string; contexts?: string[] }[];
  views?: { id: string; name: string; type: string; source: "tasks" | "things"; setup: Dict<unknown>; built_in: boolean }[];  // the tab row (an Assigned account gets Calendar and Blueprint)  // tasks waiting on a meeting that has ended (Everything accounts only)
  viewer?: Viewer; accounts?: Account[];
  appearance?: Appearance;  // this account's own  // who's looking, and (for Everything accounts) every account
  health?: Health | null;  // only for Everything accounts, once copied from Wellbeing
};

export type MeetingAsk = { connection_id: number; task_id: number; task_title: string; meeting_id: number; meeting_title: string };

export type Level = "everything" | "assigned" | "nothing";
/** Settings → Appearance, kept with the account. */
export type Appearance = { text: number; space: number; colours: { home: string | null; work: string | null; both: string | null }; same: boolean };
export type Viewer = { level: Level; user_id: string | null; name: string };
export type Account = { user_id: string; name: string; level: Level; first_seen?: string; last_seen?: string };

/** Health, from Wellbeing: what the Health pages show. Everything in it is marked Health. */
export type Night = { night: string; start: string; end: string; asleep_min: number; in_bed_min: number; source: "you" | "home_assistant" };
export type DoseToday = { id: number; medicine_id: number; time: string; amount: string; status: "taken" | "due" | "later" | "skipped" | "missed"; taken_at: string | null };
export type Medicine = {
  id: number; name: string; strength: string; schedule: string; left: number | null; counted_as: string;
  runs_out: string | null; script_by: string | null; doctor_by: string | null; pickup_from: string | null; days_left: number | null;
  details: MedicineDetails;
};
/** Everything Wellbeing keeps about a medicine: what it is, when you take it, how it reminds you, and its supply and script. */
export type MedicineDetails = {
  dose: number | null; unit: string; counted_as: string; quantity: number; group: string; notes: string;
  schedule: {
    enabled: boolean; mode: "times" | "after" | "wake"; times: string[]; amounts: Dict<number>;
    days: { mode: "daily" | "weekdays" | "interval"; weekdays: number[]; every: number; start?: string | null };
    after: { tracker_id: number; minutes: number }[]; max_per_day: number | null; wake_after: number;
    latest_time: string | null; early_window: number; only_when: { entity_id: string; at_least: number | string } | null;
    nag: "once" | "gently" | "firmly" | "custom"; nag_every: number; nag_repeats: number | null;
    hard_to_miss: boolean; hard_after: number; alarm_sound: boolean; announce: boolean;
    linked_entity: string | null; linked_time_entity: string | null;
  };
  supply: {
    enabled: boolean; count: number | null; count_at: string | null; per_day: number | null; pack: number | null;
    last_refill: string | null; supplied: number | null; history: { day: string; quantity: number }[]; refill_gap: number | null;
    repeats: number | null; prescribed: string | null; script_repeats: number | null; expires: string | null;
    warn_low: number; warn_script: number;
  };
};
export type MedicalRecord = {
  id: number; kind: "issue" | "ask" | "visit" | "vaccination" | "allergy" | "procedure" | "test" | "record";
  title: string; status: string | null; start_day: string | null; end_day: string | null; due_day: string | null;
  who: string | null; region: string | null; notes: string;
};
export type HealthDay = { day: string; mood: string | null; entries: { time: string; name: string; value: string }[] };
/** A check-in question, as Wellbeing asks it: a rating picks one answer, a list of feelings picks any. */
export type Question = { key: string; name: string; choices: string[]; chosen: string[]; many: boolean };
/** One change made in the medicine sheet, by the part of the medicine it belongs to. */
export type MedicineChange =
  | { part: "medicine"; changes: Partial<Omit<MedicineDetails, "schedule" | "supply"> & { name: string }> }
  | { part: "schedule"; changes: Partial<MedicineDetails["schedule"] & { enabled: boolean }> }
  | { part: "supply"; changes: Partial<MedicineDetails["supply"]> };
export type HealthSettings = {
  devices: string[]; speakers: string[]; tts_entity: string | null; announce_only_home: boolean;
  quiet: { enabled: boolean; start: string; end: string }; snooze_minutes: number; group_doses: boolean; swipe_away: boolean; undo: boolean;
  paused_until: string | null; sleep_goal: number;
  checkins: { enabled: boolean; times: string[]; nag: string } & Record<string, unknown>;
  hydration: { enabled: boolean; every: number; start: string; end: string } & Record<string, unknown>;
  wake: { earliest: string; fallback: string | null } & Record<string, unknown>;
};
export type Health = {
  /** Who has the log: until Stimworld takes over, Health only shows it. */
  /** The person's reminder settings and sleep goal (hours), as Wellbeing keeps them. */
  settings?: HealthSettings;
  owner?: "wellbeing" | "stimworld";
  sleep: { goal_min: number; nights: Night[]; usual_bed: string | null; usual_up: string | null };
  doses: DoseToday[]; medicines: Medicine[];
  /** Every dose of the last weeks and today, for the calendar. */
  dose_days?: { medicine_id: number; day: string; time: string; status: string; taken_at: string | null }[];
  history: HealthDay[]; records: MedicalRecord[];
  checkin: { questions: Question[] };
};
