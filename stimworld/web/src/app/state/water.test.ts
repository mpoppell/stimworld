import { afterEach, expect, test, vi } from "vitest";
import { getToast } from "./toast";
import { addWater, getWater, loadWater } from "./water";

afterEach(() => { vi.unstubAllGlobals(); });
const answer = (body: unknown) => vi.stubGlobal("fetch", async () => ({ ok: true, json: async () => body }));

test("water has sensible gaps filled, and is nothing without the Wellbeing Tracker", async () => {
  answer({ water: null });
  await loadWater();
  expect(getWater()).toBeNull();
  answer({ water: { today: 3, unit: "glasses" } });
  await loadWater(true);
  expect(getWater()).toEqual({ today: 3, goal: 8, step: 1, unit: "glasses" });
});

test("adding a glass shows at once, even when the answer has no count", async () => {
  answer({});
  await addWater();
  expect(getWater()!.today).toBe(4);
  expect(getToast().text).toBe("Water logged: 4 of 8 glasses");
});

test("it isn't asked for again within two minutes", async () => {
  answer({ water: { today: 7, unit: "glasses" } });
  await loadWater();
  expect(getWater()!.today).toBe(4);
});
