import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sample } from "../../gallery/sample";
import { addDays, mondayOf, todayIso } from "./dates";
import { decide, inboxTasks } from "./inbox";
import { setState } from "./store";
import type { Item, State } from "./types";

const base = sample.items[0];
const task = (id: number, inbox: string | null, extra: Partial<Item> = {}) =>
  ({ ...base, id, title: `T${id}`, status: "open", inbox, inbox_after: null, planned_day: null, planned_week: null, ...extra }) as Item;
let sent: [string, string, any][] = [];

beforeEach(() => {
  sent = [];
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    sent.push([init?.method ?? "GET", path, init?.body && JSON.parse(String(init.body))]);
    return { ok: true, json: async () => ({ ...sample }) };
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

test("the inbox holds what's new, oldest first, leaving Later ones until their day", () => {
  setState({ ...sample, context: { context: "both" }, items: [
    task(1, "2026-12-27T09:00:00"), task(2, "2026-12-26T09:00:00"), task(3, null),
    task(4, "2026-12-25T09:00:00", { inbox_after: addDays(todayIso(), 1) }), task(5, "2026-12-24T09:00:00", { status: "done" }),
  ] } as unknown as State);
  expect(inboxTasks().map((i) => i.id)).toEqual([2, 1]);
});

test("each choice says what to do with the task", async () => {
  const t = task(7, "2026-12-27T09:00:00");
  setState({ ...sample, items: [t] } as unknown as State);
  await decide(t, "today");
  await decide(t, "week");
  await decide(t, "day", "2027-01-05");
  await decide(t, "someday");
  await decide(t, "later");
  await decide(t, "not-mine");
  expect(sent.map(([m, p, b]) => [m, p, b])).toEqual([
    ["PATCH", "api/items/7", { planned_day: todayIso() }],
    ["PATCH", "api/items/7", { planned_week: mondayOf(todayIso()) }],
    ["PATCH", "api/items/7", { planned_day: "2027-01-05" }],
    ["POST", "api/items/7/inbox", { seen: true }],
    ["POST", "api/items/7/inbox", { later: true }],
    ["POST", "api/items/7/archive", undefined],
  ]);
});
