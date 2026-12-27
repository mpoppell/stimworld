import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { sample } from "../../gallery/sample";
import { dropMany } from "./drop";
import { changeMany, clearPicks, pick, picked } from "./selection";
import { setState, ui } from "./store";
import type { Item, State } from "./types";

let sent: [string, string, any][] = [];
const items = sample.items.filter((i) => i.status === "open").slice(0, 4) as Item[];
const ids = items.map((i) => i.id);

beforeEach(() => {
  setState({ ...sample } as unknown as State);
  clearPicks();
  sent = [];
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    sent.push([init?.method ?? "GET", path, init?.body && JSON.parse(String(init.body))]);
    return { ok: true, json: async () => ({ ...sample }) };
  });
});
afterEach(() => { vi.unstubAllGlobals(); });

test("a click picks or unpicks; a shift-click picks the run between", () => {
  pick(ids[0], {}, ids);
  pick(ids[2], { shift: true }, ids);
  expect(picked()).toEqual([ids[0], ids[1], ids[2]]);
  pick(ids[1], {}, ids);
  expect(picked()).toEqual([ids[0], ids[2]]);
});

test("a change to the picked tasks goes in one, and ends picking", async () => {
  pick(ids[0], {}, ids);
  pick(ids[1], {}, ids);
  await changeMany({ planned_day: "2027-01-05" });
  expect(sent).toEqual([["POST", "api/items/bulk", { ids: [ids[0], ids[1]], change: { planned_day: "2027-01-05" } }]]);
  expect(picked()).toEqual([]);
});

test("dropping picked tasks on a day plans them all in one change", async () => {
  await dropMany([items[0], items[1]], { from: "today", to: "day:2027-01-06", after: null, before: null });
  expect(sent).toEqual([["POST", "api/items/bulk", { ids: [ids[0], ids[1]], change: { planned_day: "2027-01-06" } }]]);
});

test("dropping on a stream, Done, or Unplanned is one change too", async () => {
  await dropMany([items[0], items[1]], { from: "today", to: "stream:7", after: null, before: null });
  await dropMany([items[0], items[1]], { from: "today", to: "done", after: null, before: null });
  await dropMany([items[0], items[1]], { from: "today", to: "unplanned", after: null, before: null });
  expect(sent.map(([, , b]) => b.change)).toEqual([{ streams: [7] }, { complete: true }, { unplan: true }]);
});

test("a zone with no one change drops them one by one, in their order", async () => {
  ui.renderPending = false;
  await dropMany([items[0], items[1]], { from: "today", to: "upcoming", after: null, before: null });
  expect(sent.filter(([m]) => m === "PATCH").map(([, p]) => p)).toEqual([`api/items/${ids[0]}`, `api/items/${ids[1]}`]);
});
