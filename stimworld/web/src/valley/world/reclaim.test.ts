import { beforeEach, expect, test, vi } from "vitest";
import { isReclaimed, RECLAIM, RECLAIMED, reclaimCost, setReclaimed } from "./reclaim";

const ruin = (more: object = {}) => ({ x: 0, z: 0, w: 100, d: 80, r: 120, floors: 1, face: [0, 1], label: "Old shop", type: {}, key: "ruin:3", ...more }) as any;
beforeEach(() => { RECLAIMED.clear(); delete RECLAIM.save; });

test("every ruin starts abandoned", () => {
  expect(isReclaimed(ruin())).toBe(false);
  expect(isReclaimed(null)).toBe(false);
});

test("reclaiming one is kept and saved, and can be undone", () => {
  const save = vi.fn(); RECLAIM.save = save;
  setReclaimed(ruin(), true);
  expect(isReclaimed(ruin())).toBe(true);
  expect(isReclaimed(ruin({ key: "ruin:4" }))).toBe(false);
  expect(save).toHaveBeenLastCalledWith(["ruin:3"]);
  setReclaimed(ruin(), false);
  expect(isReclaimed(ruin())).toBe(false);
  expect(save).toHaveBeenLastCalledWith([]);
});

test("bigger ruins cost more to reclaim", () => {
  expect(reclaimCost(ruin())).toBe(80);
  expect(reclaimCost(ruin({ floors: 2 }))).toBe(160);
  expect(reclaimCost(ruin({ floors: 6 }))).toBe(240);
  expect(reclaimCost(ruin({ farm: {} }))).toBe(120);
});
