import { afterEach, expect, test, vi } from "vitest";
import { dropInto } from "./drop";
import { setState } from "./store";
import { getToast } from "./toast";
import type { Item, State } from "./types";

afterEach(() => { vi.unstubAllGlobals(); });

test("dropping a task on an importance changes its importance", async () => {
  const item = { id: 3, title: "Paint", importance: "normal", focus: false } as Item;
  const state = { now: new Date().toISOString(), today: "2026-12-26", items: [item] } as State;
  setState(state);
  const sent: [string, unknown][] = [];
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => { sent.push([path, init?.body && JSON.parse(String(init.body))]); return { ok: true, json: async () => state }; });
  await dropInto(item, { from: "importance:normal", to: "importance:high", after: null, before: null });
  expect(sent).toEqual([["api/items/3", { importance: "high" }]]);
  expect(getToast().text).toBe("Paint is high importance now");
});
