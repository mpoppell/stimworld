import { beforeEach, expect, test, vi } from "vitest";
import { act } from "./api";
import { sample } from "../../gallery/sample";
import { beforeNextDraw, changed, holdItem, onChange, releaseItem, S, setState, ui } from "./store";
import { getToast } from "./toast";
import type { Item, State } from "./types";

const state = (more = {}) => ({ now: new Date().toISOString(), items: [], ...more }) as unknown as State;
const reply = (body: unknown, status = 200) => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status })));

beforeEach(() => { ui.dragging = false; setState(state()); });

test("moved rows are put back last one first, because each was noted beside what was there then", () => {
  const order: number[] = [];
  for (const n of [1, 2, 3]) beforeNextDraw(() => order.push(n));
  changed();
  expect(order).toEqual([3, 2, 1]);
});

test("everything on screen hears about new data, until it stops listening", () => {
  const draw = vi.fn();
  const stop = onChange(draw);
  setState(state({ version: "9" }));
  expect(S.version).toBe("9");
  changed();
  expect(draw).toHaveBeenCalledTimes(2);
  stop();
  changed();
  expect(draw).toHaveBeenCalledTimes(2);
});

test("nothing is drawn while you're dragging, and it catches up after", () => {
  const draw = vi.fn();
  onChange(draw);
  ui.dragging = true;
  setState(state({ version: "10" }));
  expect(draw).not.toHaveBeenCalled();
  expect(ui.renderPending).toBe(true);
  ui.dragging = false;
  changed();
  expect(draw).toHaveBeenCalledOnce();
  expect(ui.renderPending).toBe(false);
});

test("a change takes the new data and says what happened, with Undo where there is one", async () => {
  reply(state({ version: "11", undo: { label: "x" } }));
  await act("POST", "api/items/1/complete", undefined, "Completed");
  expect(S.version).toBe("11");
  expect(getToast()).toMatchObject({ text: "Completed", undo: true });
});

test("a change that fails says why, and keeps the data", async () => {
  reply({ detail: "That stream is archived" }, 400);
  await expect(act("POST", "api/items")).rejects.toMatchObject({ shown: true, status: 400 });
  expect(getToast()).toMatchObject({ text: "That stream is archived", error: true });
  expect(S.items).toEqual([]);
});

test("what a drag moved by hand is put back just before the next draw, once", () => {
  const order: string[] = [];
  onChange(() => order.push("draw"));
  beforeNextDraw(() => order.push("put back"));
  changed();
  changed();
  expect(order).toEqual(["put back", "draw", "draw"]);
});

test("a change waiting to be saved stays on screen whatever fresh data comes, until it's saved", () => {
  const task = { ...sample.items[0], id: 5, title: "Pack", checklist: [] } as Item;
  setState({ ...sample, items: [task] } as State);
  const held = holdItem(5, { checklist: [{ id: "a", text: "Passport", done: true }] });
  expect(S.items[0].checklist).toEqual([{ id: "a", text: "Passport", done: true }]);
  setState({ ...sample, items: [{ ...task, title: "Pack for Bali" }] } as State);  // fresh data from elsewhere, without the change yet
  expect([S.items[0].title, S.items[0].checklist?.[0]?.done]).toEqual(["Pack for Bali", true]);
  const later = holdItem(5, { checklist: [] });
  releaseItem(held);  // the earlier one saved: the later one still holds
  setState({ ...sample, items: [task] } as State);
  expect(S.items[0].checklist).toEqual([]);
  releaseItem(later);
  setState({ ...sample, items: [{ ...task, checklist: [{ id: "z", text: "From the server", done: false }] }] } as State);
  expect(S.items[0].checklist?.[0]?.text).toBe("From the server");
});
