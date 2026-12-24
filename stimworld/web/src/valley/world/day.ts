/* day (world)
   For: your day as the valley knows it: tasks, doses, meetings, supplies, and what they're worth.
   Remember: DATA is the one copy. After changing it, tell the panels. */
import { LIVE } from "./live";
import type { Day, Live, Task } from "./types";

export const SUPPLY: { n: number | null } = { n: null }; // supplies to build with (worked out in Build mode, below)
export const DATA: Day = {
  day: 1, finished: 3, points: 400, // the starting point: day one, only today's three finished (nothing reclaimed yet); points: sample supplies to try building with
  power: { battery: 74, solar: 1.2, grid: 0.0 },
  weather: "Clear",
  dee: "cleaning",
  doses: [{ name: "Calmroot", amount: "3 drops", at: "6:00am", taken: true }, { name: "Brightleaf", amount: "2 drops", at: "8:00am", taken: false, due: true, tracker: 18 }, { name: "Quickfern", amount: "1 drop", at: "4:00pm", taken: false }],
  supplies: [{ name: "Brightleaf", left: 21 }, { name: "Vitamin D", left: 40 }, { name: "Fish oil", left: 6, low: true }, { name: "Calmroot", left: 18 }],
  checks: [{ name: "Water the plants", done: true }, { name: "Morning walk", done: true }, { name: "Inbox to zero", done: false }],
  meetings: [{ title: "Daily stand-up", at: "9:45am", until: "10:00am", ctx: "work", past: true }, { title: "Sprint review", at: "1:00pm", until: "2:00pm", ctx: "work", now: true }, { title: "1:1", at: "3:30pm", until: "4:00pm", ctx: "work" }],
  upcoming: [{ id: 901, title: "Plan the Q1 roadmap", day: "Wednesday", ctx: "work", stream: "Projects" }, { id: 902, title: "Book the gutter clean", day: "Friday", ctx: "home", stream: "Home projects" }],
  water: { today: 3, goal: 8, unit: "glasses", step: 1 },
  streamDone: {}, wellDays: 0, meetingsHeld: 0,
  tasks: [
    { id: 1, title: "Write the UAT test plan", ctx: "work", stream: "Development", stage: "started", focus: true, importance: "high", subtasks: [1, 1, 0, 0], due: "Today", estimate: 90 },
    { id: 2, title: "Confirm the test environment", ctx: "work", stream: "Development", stage: "built", importance: "normal", blocks: [1] },
    { id: 3, title: "Reply to the vendor about redlines", ctx: "work", stream: "Admin and meetings", stage: "planned", importance: "normal", estimate: 15 },
    { id: 4, title: "Review homepage copy", ctx: "work", stream: "Design", stage: "waiting", importance: "normal", waiting: "Copy from the content team" },
    { id: 5, title: "Web WIP", ctx: "work", stream: "Projects", stage: "planned", importance: "normal", due: "Tomorrow 9:15am" },
    { id: 6, title: "Prep stand-up notes", ctx: "work", stream: "Admin and meetings", stage: "built", importance: "low" },
    { id: 7, title: "Book the meter upgrade", ctx: "home", stream: "Home projects", stage: "started", importance: "normal", estimate: 30 },
    { id: 8, title: "Clean the green bin", ctx: "home", stream: "Chores", stage: "planned", importance: "low" },
    { id: 9, title: "Fix the gutter downpipe", ctx: "home", stream: "Home projects", stage: "planned", importance: "high", blocks: [] },
    { id: 10, title: "Meal prep for the week", ctx: "home", stream: "Chores", stage: "built", importance: "normal" },
    { id: 11, title: "Buy downpipe brackets", ctx: "home", stream: "Home projects", stage: "planned", importance: "normal", blocks: [9] },
  ],
};
if (LIVE) {
  ["day", "finished", "points", "tasks", "streamDone", "meetings", "upcoming"].forEach((k) => { if (LIVE[k] !== undefined && LIVE[k] !== null) Object.assign(DATA, { [k]: LIVE[k] }); });
  DATA.power = { battery: LIVE.power ? LIVE.power.battery : null, solar: LIVE.power ? LIVE.power.solar : null, grid: null };
  DATA.weather = LIVE.weather || null; DATA.dee = LIVE.dee || null;
  applyWell(LIVE); DATA.checks = [];
}
/* the clinic's view of your Wellbeing Tracker: today's doses (and which are due now), supplies running low, alerts */
export function applyWell(d: Live) {
  const w = d && d.wellbeing;
  DATA.doses = w ? w.doses.map((x: any) => ({ name: x.name, amount: x.amount || "", at: x.at, taken: x.taken, due: x.due, status: x.status, tracker: x.tracker, reminder: x.reminder })) : [];
  DATA.supplies = w ? w.low.map((x: any) => ({ name: x.name, low: true, left: `${x.days} days` })) : [];
  DATA.water = w ? w.water : null;
  DATA.alerts = w ? w.alerts : []; DATA.doctor = w ? w.doctor : null; DATA.wellPanel = w ? w.panel : null;
  DATA.wellDays = d ? d.well_days || 0 : 0;
  DATA.meetingsHeld = d ? d.meetings_held || 0 : 0;
}
export const pct = (v: unknown) => (typeof v === "number" ? v + "%" : "—"), kw = (v: unknown) => (typeof v === "number" ? v + " kW" : "—");
const SUPPLY_FOR: Record<string, number> = { low: 1, normal: 3, high: 5, critical: 8 };
export const earns = (t: Task) => t.supplies ?? SUPPLY_FOR[t.importance || "normal"] ?? 3;
export const STAGE = { planned: "Planned", started: "Under way", built: "Done today", waiting: "Waiting" };
// Sample all-time counts of finished tasks per stream: these set each building's tier
if (!LIVE) DATA.streamDone = { "Development": 1, "Admin and meetings": 1, "Chores": 1 }; // the starting point: only today's finished work
/* Ruins stay abandoned until the colony reclaims them. Finishing tasks no longer does it (tasks earn supplies now),
   so for now every ruin starts abandoned; the editor can still preview one reclaimed. */
export const isReclaimed = (_ruin: unknown) => false;
// clinic: Wellbeing, on the home bank. It grows with how steadily doses are taken: a field tent, then a timber clinic,
// then a small hospital with a ward wing and a glass atrium. Supply crates stand outside at every tier.
if (!LIVE) DATA.wellDays = 0; // days with every dose taken (live: from the Wellbeing Tracker): the clinic starts as the field tent
if (!LIVE) DATA.meetingsHeld = 0;
