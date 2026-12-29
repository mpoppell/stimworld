import { expect, test } from "vitest";
import { gatherNotices } from "./noticeList";

const day = {
  doses: [{ name: "Vitamin D", amount: "1 tablet", at: "8:00am", taken: false, due: true, tracker: 18, reminder: "7" }, { name: "Iron", amount: "", at: "6:00pm", taken: false, due: false, tracker: 19 }],
  supplies: [{ name: "Fish oil", left: "6 days", low: true }, { name: "Calmroot", left: "18 days" }],
  alerts: [], doctor: null,
  meetings: [{ title: "Sprint review", at: "1:00pm", until: "2:00pm", now: true }, { title: "Stand-up", at: "9:45am", until: "10:00am", past: true }],
} as any;

test("each building gathers what's waiting there, doses first", () => {
  const all = gatherNotices(day, new Set());
  expect(all.filter((n) => n.place === "clinic").map((n) => n.title)).toEqual(["Vitamin D 1 tablet is due", "Fish oil is running low"]);
  expect(all.filter((n) => n.place === "plaza").map((n) => n.title)).toEqual(["Sprint review is on now"]);
});

test("cleared ones are left out", () => {
  const all = gatherNotices(day, new Set());
  expect(gatherNotices(day, new Set([all[1].id])).map((n) => n.title)).toEqual(["Vitamin D 1 tablet is due", "Sprint review is on now"]);
});

test("a dose that's taken or not yet due waits nowhere", () => {
  const taken = { ...day, doses: [{ ...day.doses[0], taken: true }, day.doses[1]] };
  expect(gatherNotices(taken, new Set()).some((n) => n.dose)).toBe(false);
});
