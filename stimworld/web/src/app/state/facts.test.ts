import { beforeEach, expect, test, vi } from "vitest";
import { taskFacts } from "./facts";
import { setState } from "./store";
import type { Item, Link, State } from "./types";

const link = (kind: string, title: string, more: Partial<Link> = {}) => ({ kind, title, status: "open", ...more }) as Link;
const item = (more: Partial<Item> = {}) => ({
  id: 1, title: "Paint", status: "open", source: "manual", kind: "task", importance: "normal", streams: [7], contexts: [], connections: [],
  carried: 0, seconds: 0, source_fields: {}, source_depends_on: [], ...more }) as Item;
const words = (more: Partial<Item>, hide?: Parameters<typeof taskFacts>[1]) => taskFacts(item(more), hide).map((f) => f.text);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-07T10:00:00") });
  setState({
    now: new Date("2026-12-07T10:00:00").toISOString(), today: "2026-12-07", context: { context: "both" }, items: [], settings: {},
    streams: [{ id: 7, name: "House", color: "teal" }, { id: 8, name: "Garden", color: "green" }],
    register: { things: [{ id: 1, name: "Home", parent_id: null }, { id: 2, name: "Upstairs", parent_id: 1 }, { id: 3, name: "Study", parent_id: 2 }] },
  } as unknown as State);
});

test("a plain task only says its stream, and nothing where the stream is already plain", () => {
  expect(words({})).toEqual(["House"]);
  expect(words({}, { stream: true })).toEqual([]);
  expect(words({ streams: [7, 8] }, { stream: true })).toEqual(["House", "Garden"]);
});

test("what's pressing comes first, and marked as such", () => {
  const facts = taskFacts(item({ importance: "critical", overdue: true, due: "2026-12-06", carried: 2 }));
  expect(facts.map((f) => [f.kind, f.text])).toEqual([["urgent", "Critical"], ["accent", "Carried over ×2"], ["urgent", "Due Yesterday"], ["stream", "House"]]);
});

test("the planned day shows unless the list is that day", () => {
  expect(words({ planned_day: "2026-12-08" })).toContain("Tomorrow");
  expect(words({ planned_day: "2026-12-08" }, { day: true })).not.toContain("Tomorrow");
  expect(words({ planned_day: "2026-12-07", planned_time: "13:00", estimate: 45 })[0]).toMatch(/, 45 min$/);
});

test("where it is says the last two places, with the whole path behind it", () => {
  const [where] = taskFacts(item({ thing_id: 3, streams: [] }));
  expect([where.text, where.title]).toEqual(["Upstairs › Study", "Home › Upstairs › Study"]);
  expect(words({ thing_id: 3, streams: [] }, { place: true })).toEqual([]);
});

test("an Asana task leads with its score", () => {
  expect(words({ source: "asana", source_score: 12, source_status: "Doing", source_fields: { Effort: 3 } })).toEqual(["12", "House", "Doing", "Effort 3"]);
});

test("one connection is spelled out: what blocks it, then its subtasks, then being ready", () => {
  const last = (more: Partial<Item>) => words({ streams: [], ...more }).at(-1);
  expect(last({ connections: [link("depends_on", "Buy paint"), link("linked", "Colours")] })).toBe("Depends on Buy paint, 1 more");
  expect(last({ connections: [link("subtask", "Sand"), link("subtask", "Prime")], subtask_progress: { done: 1, total: 2 } })).toBe("1 of 2 subtasks");
  expect(last({ connections: [link("depends_on", "Buy paint", { status: "done" })] })).toBe("Ready to start");
  expect(last({ connections: [link("parent", "Study")] })).toBe("Subtask of Study");
  expect(last({ source_depends_on: [{ name: "Sign-off", assignee: "Sam" }] })).toBe("Depends on Sign-off (Sam)");
});

test("waiting isn't said twice when it already says what it depends on", () => {
  expect(words({ waiting: true })).toContain("Waiting");
  expect(words({ waiting: true, connections: [link("depends_on", "Buy paint")] })).not.toContain("Waiting");
});
