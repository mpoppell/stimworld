import { expect, test } from "vitest";
import { health as sampleHealth } from "../../gallery/sample";
import { average, canChange, dayLetter, duration, lastNight, medicineRequest, sideBySide, supplyTone, timesFrom, weekShort } from "./health";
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
  expect(medicineRequest(m, { part: "medicine", changes: { name: "New", dose: 2 } })).toEqual(["PUT", `/api/health/medicines/${m.id}`, { name: "New", dose: 2 }]);
  expect(medicineRequest(m, { part: "supply", changes: { pack: 60 } })).toEqual(["PUT", `/api/health/medicines/${m.id}/supply`, { pack: 60 }]);
  expect(medicineRequest(m, { part: "schedule", changes: { times: ["07:00"] } }))
    .toEqual(["PUT", `/api/health/medicines/${m.id}/schedule`, { enabled: m.details.schedule.enabled, settings: { times: ["07:00"] } }]);
  expect(medicineRequest(m, { part: "schedule", changes: { enabled: false } }))
    .toEqual(["PUT", `/api/health/medicines/${m.id}/schedule`, { enabled: false, settings: {} }]);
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
