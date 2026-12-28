import { beforeEach, expect, test, vi } from "vitest";
import * as live from "../world/live";

vi.mock("../world/live", () => ({ liveApi: vi.fn() }));
import { REPLAY } from "../world/replay";
import { handleCarried, nextMonday, planWeek } from "./carried";

beforeEach(() => { REPLAY.handled = {}; });

test("planning goes to the week after the one replayed, but never into the past", () => {
  expect(nextMonday("2026-12-28")).toBe("2027-01-04");
  expect(planWeek("2026-12-21", "2026-12-30")).toEqual({ monday: "2026-12-28", label: "This week" });  // last week's: this week
  expect(planWeek("2026-11-30", "2026-12-30")).toEqual({ monday: "2026-12-28", label: "This week" });  // a month ago: still this week
  expect(planWeek("2026-12-28", "2026-12-30")).toEqual({ monday: "2027-01-04", label: "Next week" });
});

test("each way tells Stimworld, and the card shows what was done", async () => {
  const call = vi.mocked(live.liveApi).mockReset().mockResolvedValue({});
  await handleCarried(5, "next", "2026-12-07", "2026-12-10");
  await handleCarried(6, "inbox", "2026-12-07", "2026-12-10");
  await handleCarried(7, "drop", "2026-12-07", "2026-12-10");
  expect(call.mock.calls.map(([path, o]) => [path, o?.method, o?.body])).toEqual([
    ["api/items/5", "PATCH", JSON.stringify({ planned_day: null, planned_week: "2026-12-14" })],
    ["api/items/6/inbox", "POST", JSON.stringify({ back: true })],
    ["api/items/7/archive", "POST", undefined],
  ]);
  expect(REPLAY.handled).toEqual({ 5: "Planned for the week of 14 Dec", 6: "Back in the Inbox", 7: "Dropped" });
});

test("if Stimworld says no, it's offered again", async () => {
  vi.mocked(live.liveApi).mockReset().mockRejectedValue(new Error("no"));
  await handleCarried(5, "drop", "2026-12-07", "2026-12-10");
  expect(REPLAY.handled).toEqual({});
});
