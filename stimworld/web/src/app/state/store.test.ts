import { beforeEach, expect, test, vi } from "vitest";
import { act } from "./api";
import { beforeNextDraw, changed, onChange, S, setState, ui } from "./store";
import { getToast } from "./toast";
import type { State } from "./types";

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
