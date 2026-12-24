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

test("an account that isn't Everything never asks for Wellbeing's water", async () => {
  const { setState, S } = await import("./store");
  const asked = vi.fn(async () => ({ ok: true, json: async () => ({ water: { today: 1 } }) }));
  vi.stubGlobal("fetch", asked);
  setState({ ...(S ?? {}), viewer: { level: "assigned", user_id: "u-em", name: "Em" } } as never);
  await loadWater(true);
  expect(asked).not.toHaveBeenCalled();
  setState({ ...S, viewer: { level: "everything", user_id: "u-pops", name: "Pops" } } as never);
});
