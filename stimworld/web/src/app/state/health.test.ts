import { expect, test } from "vitest";
import { health as sampleHealth } from "../../gallery/sample";
import { average, canChange, dayLetter, duration, lastNight, medicineRequest, pauseUntil, pickupText, sideBySide, supplyTone, takeoverText, timesFrom, weekShort } from "./health";
import type { Night } from "./types";

const night = (n: string, asleep: number): Night => ({ night: n, start: `${n}T00:00:00`, end: `${n}T07:00:00`, asleep_min: asleep, in_bed_min: asleep + 10, source: "you" });

test("a length of time is said in hours and minutes", () => {
  expect(duration(449)).toBe("7 h 29 min");
  expect(duration(480)).toBe("8 h");
  expect(duration(45)).toBe("45 min");
});

test("last night is the newest night", () => {
  expect(lastNight([night("2026-12-23", 400), night("2026-12-25", 500), night("2026-12-24", 450)])?.night).toBe("2026-12-25");
  expect(lastNight([])).toBeNull();
});

test("the average and how far short of the goal this week is", () => {
  const nights = [night("2026-12-24", 420), night("2026-12-25", 480)];
  expect(average(nights)).toBe(450);
  expect(weekShort(nights, 480)).toBe(60);
  expect(weekShort([night("2026-12-25", 500)], 480)).toBe(0);
});

test("supply is calm, low or urgent by days left", () => {
  expect(supplyTone(null)).toBe("calm");
  expect(supplyTone(30)).toBe("calm");
  expect(supplyTone(9)).toBe("low");
  expect(supplyTone(3)).toBe("urgent");
});

test("a night's day letter is the morning you woke", () => expect(dayLetter("2026-12-25")).toBe("F"));

test("the side-by-side week reads newest first, each day matched or with what differed", () => {
  const days = {
    "2026-12-24": { compared: 3, differences: [], skipped: [], runs: 9 },
    "2026-12-25": { compared: 4, differences: ["Morning tablet on 2026-12-25: Wellbeing plans 8:30pm, Stimworld doesn't"], skipped: ["Allergy pill (only on some days, which needs Home Assistant)"], runs: 2 },
  };
  expect(sideBySide(days)).toEqual({
    matched: 1, total: 2,
    lines: [
      { day: "2026-12-25", text: "1 difference", details: ["Morning tablet on 2026-12-25: Wellbeing plans 8:30pm, Stimworld doesn't", "Not compared: Allergy pill (only on some days, which needs Home Assistant)"] },
      { day: "2026-12-24", text: "All 3 doses matched", details: [] },
    ],
  });
  expect(sideBySide({}).total).toBe(0);
});

test("each change in the medicine sheet goes to its own route", () => {
  const m = sampleHealth.medicines[0];
  expect(medicineRequest(m, { part: "medicine", changes: { name: "New", dose: 2 } })).toEqual(["PUT", `api/health/medicines/${m.id}`, { name: "New", dose: 2 }]);
  expect(medicineRequest(m, { part: "supply", changes: { pack: 60 } })).toEqual(["PUT", `api/health/medicines/${m.id}/supply`, { pack: 60 }]);
  expect(medicineRequest(m, { part: "schedule", changes: { times: ["07:00"] } }))
    .toEqual(["PUT", `api/health/medicines/${m.id}/schedule`, { enabled: m.details.schedule.enabled, settings: { times: ["07:00"] } }]);
  expect(medicineRequest(m, { part: "schedule", changes: { enabled: false } }))
    .toEqual(["PUT", `api/health/medicines/${m.id}/schedule`, { enabled: false, settings: {} }]);
});

test("Health changes wait until Stimworld has the log", () => {
  expect(canChange({ ...sampleHealth, owner: "wellbeing" })).toBe(false);
  expect(canChange({ ...sampleHealth, owner: "stimworld" })).toBe(true);
});

test("check-in times are read from what was typed, in order, once each", () => {
  expect(timesFrom("20:00, 9:00")).toEqual(["09:00", "20:00"]);
  expect(timesFrom("9:00 9:00")).toEqual(["09:00"]);
  expect(timesFrom("9am")).toBeNull();
  expect(timesFrom("25:00")).toBeNull();
});

test("Settings says where the takeover stands and which buttons to show", () => {
  const owner = (o: string, since: string | null, matched: number, back = false, off: string | null = null) =>
    ({ state: { owner: o, since, ...(off ? { wellbeing_off: off } : {}) }, ready: matched >= 2, matched_days: matched, can_hand_back: back });
  expect(takeoverText(owner("wellbeing", null, 0))).toEqual({ text: "Stimworld takes over once its plan has matched Wellbeing's for 2 days in a row. 0 of 2 so far.", button: "early", switchOff: false });
  expect(takeoverText(owner("wellbeing", null, 1))).toEqual({ text: "Stimworld takes over once its plan has matched Wellbeing's for 2 days in a row. 1 of 2 so far.", button: "early", switchOff: false });
  expect(takeoverText(owner("wellbeing", null, 2))).toEqual({ text: "Matched for 2 days in a row: Stimworld is ready to take over your reminders and log.", button: "take", switchOff: false });
  expect(takeoverText(owner("stimworld", "2026-12-27T01:00:00+00:00", 2, true))).toEqual({ text: "Stimworld has your health log since 27 Dec. You can hand it back to Wellbeing until 10 Jan.", button: "back", switchOff: true });
  expect(takeoverText(owner("stimworld", "2026-12-27T01:00:00+00:00", 2, false))).toEqual({ text: "Stimworld has your health log since 27 Dec.", button: null, switchOff: true });
  expect(takeoverText(owner("stimworld", "2026-12-27T01:00:00+00:00", 2, false, "2026-12-29T01:00:00+00:00")))
    .toEqual({ text: "Stimworld has your health log since 27 Dec. Wellbeing was switched off on 29 Dec; its backup is in Home Assistant's backups.", button: null, switchOff: false });
});

test("pausing reminders: for a while, or until 8am, with this device's offset", () => {
  const now = new Date("2026-12-25T13:30:00+11:00"), at = (iso: string) => new Date(iso).getTime(), hour = 3600000;
  expect(at(pauseUntil("hour", now))).toBe(now.getTime() + hour);
  expect(at(pauseUntil("day", now))).toBe(now.getTime() + 24 * hour);
  expect(at(pauseUntil("week", now))).toBe(now.getTime() + 7 * 24 * hour);
  for (const from of [now, new Date("2026-12-25T06:00:00+11:00")]) {
    const morning = new Date(pauseUntil("morning", from));
    expect(morning.getHours()).toBe(8);
    expect(morning.getTime() > from.getTime() && morning.getTime() - from.getTime() <= 24 * hour).toBe(true);
  }
  expect(pauseUntil("hour", now)).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/);
});

test("the next pharmacy pickup says from when, or now once that day has come", () => {
  expect(pickupText(null, "2027-01-02")).toBe("");
  expect(pickupText("2027-01-10", "2027-01-02")).toBe("From 10 Jan");
  expect(pickupText("2027-01-02", "2027-01-02")).toBe("Now");
  expect(pickupText("2026-12-20", "2027-01-02")).toBe("Now, since 20 Dec");
});
