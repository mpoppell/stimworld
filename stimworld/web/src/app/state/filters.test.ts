import { beforeEach, expect, test } from "vitest";
import { marker, visibleItems } from "./filters";
import { setState, ui } from "./store";
import { taskTable } from "./task-table";
import type { Item, State } from "./types";

const item = (id: number, more: Partial<Item> = {}) => ({ id, title: `Task ${id}`, description: "", status: "open", contexts: [], ...more }) as Item;
const show = (items: Item[], context = "both") =>
  setState({ now: new Date().toISOString(), today: "2026-12-07", context: { context }, items } as State);
const ids = () => visibleItems().map((i) => i.id);

beforeEach(() => Object.assign(ui, { filter: "all", search: "", sort: "mine" }));

test("Home and Work hide each other's tasks, and never one that belongs to neither", () => {
  const items = [item(1, { contexts: ["home"] }), item(2, { contexts: ["work"] }), item(3)];
  show(items, "home");
  expect(ids()).toEqual([1, 3]);
  show(items, "both");
  expect(ids()).toEqual([1, 2, 3]);
});

test("finished work shows for the rest of the day, and always under Completed", () => {
  show([item(1), item(2, { status: "done", completed_at: "2026-12-07T09:00:00" }), item(3, { status: "done", completed_at: "2026-12-06T09:00:00" })]);
  expect(ids()).toEqual([1, 2]);
  ui.filter = "done";
  expect(ids()).toEqual([2, 3]);
});

test("a marker filter shows only tasks with that marker", () => {
  show([item(1), item(2, { waiting: true })]);
  ui.filter = "waiting";
  expect(ids()).toEqual([2]);
});

test("search looks in the title and the notes, in any case", () => {
  show([item(1, { title: "Buy PRIMER" }), item(2, { description: "needs primer" }), item(3)]);
  ui.search = " primer ";
  expect(ids()).toEqual([1, 2]);
});

test("other orders keep your order for ties, and put tasks without a value last", () => {
  show([item(1), item(2, { due: "2026-12-20" }), item(3, { due: "2026-12-10" }), item(4)]);
  ui.sort = "due";
  expect(ids()).toEqual([3, 2, 1, 4]);
  show([item(1), item(2, { source_rank: 1 }), item(3, { source_rank: 5 })]);
  ui.sort = "score";
  expect(ids()).toEqual([3, 2, 1]);
});

test("the coloured edge shows the most pressing marker", () => {
  expect(marker(item(1, { waiting: true, focus: true }))).toBe("waiting");
  expect(marker(item(1, { focus: true, today: true }))).toBe("focus");
  expect(marker(item(1, { status: "done", focus: true }))).toBe("");
});

const VIEWS = [
  { id: "board", name: "Board", type: "board", source: "tasks", setup: {}, built_in: true },
  { id: "blueprint", name: "Blueprint", type: "tree", source: "things", setup: { mode: "tree" }, built_in: true },
];

test("a tasks tab's filters choose its tasks, and a things tab's don't", () => {
  const items = [item(1, { source: "asana" }), item(2, { source: "stimworld" })];
  setState({ now: new Date().toISOString(), today: "2026-12-07", context: { context: "both" }, items, streams: [], views: VIEWS } as unknown as State);
  Object.assign(ui, { tab: "board", taskTable: undefined });
  taskTable.setLook({ filters: { from: { op: "any", values: ["Asana"] } } });
  expect(ids()).toEqual([1]);
  ui.tab = "blueprint";
  expect(ids()).toEqual([1, 2]);
});
