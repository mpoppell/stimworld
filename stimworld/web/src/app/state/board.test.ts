import { beforeEach, expect, test } from "vitest";
import { sample } from "../../gallery/sample";
import { BOARD_CHIPS, boardColumns, chipsMatch, setBoardBy, statusOf, toggleChip } from "./board";
import { addDays, todayIso } from "./dates";
import { setState, ui } from "./store";
import type { Item, State } from "./types";

const task = (id: number, more: Partial<Item> = {}) => ({ ...sample.items[0], id, title: `T${id}`, status: "open", importance: "normal", focus: false, in_progress: false, waiting: false, watching: false, ongoing: false, due: null, planned_day: null, ...more }) as Item;

beforeEach(() => { setState({ ...sample } as State); ui.boardChips = []; setBoardBy("stream"); });

test("status: waiting wins, then in progress, else to do", () => {
  expect([statusOf(task(1)), statusOf(task(2, { in_progress: true })), statusOf(task(3, { in_progress: true, waiting: true }))]).toEqual(["todo", "in_progress", "waiting"]);
});

test("columns by importance or status, each a place to drop", () => {
  const items = [task(1, { importance: "high" }), task(2, { importance: "low", waiting: true }), task(3, { in_progress: true })];
  expect(boardColumns("importance", items).map((c) => [c.title, c.zone, c.tasks.map((t) => t.id)])).toEqual([
    ["Critical", "importance:critical", []], ["High", "importance:high", [1]], ["Normal", "importance:normal", [3]], ["Low", "importance:low", [2]]]);
  expect(boardColumns("status", items).map((c) => [c.title, c.zone, c.tasks.map((t) => t.id)])).toEqual([
    ["To do", "status:todo", [1]], ["In progress", "status:in_progress", [3]], ["Waiting", "status:waiting", [2]]]);
});

test("chips: one click each, and every chip on must match", () => {
  const today = todayIso();
  expect(BOARD_CHIPS.map(([k]) => k)).toEqual(["focus", "in_progress", "waiting", "watching", "ongoing", "high", "due", "today"]);
  toggleChip("high");
  toggleChip("due");
  const a = task(1, { importance: "critical", due: addDays(today, 2) }), b = task(2, { importance: "high" }), c = task(3, { due: today });
  expect([a, b, c].filter(chipsMatch).map((t) => t.id)).toEqual([1]);
  toggleChip("due");
  expect([a, b, c].filter(chipsMatch).map((t) => t.id)).toEqual([1, 2]);
  expect(ui.boardChips).toEqual(["high"]);
});
