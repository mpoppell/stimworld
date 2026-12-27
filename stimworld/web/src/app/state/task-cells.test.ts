import { beforeEach, expect, test } from "vitest";
import { sample } from "../../gallery/sample";
import { setState } from "./store";
import { taskCellChange, taskCellChoices, taskCellKind, taskCellValue } from "./task-cells";
import type { Item, State } from "./types";

const task = (more: Partial<Item> = {}) => ({ ...sample.items[0], id: 7, title: "Paint", source: "local", syncs: [], importance: "normal",
  planned_day: "2026-12-28", planned_week: null, due: null, estimate: 30, streams: [1], primary_stream_id: 1, ...more }) as Item;

beforeEach(() => { setState({ ...sample, streams: [{ ...sample.streams[0], id: 1, name: "Garden" }, { ...sample.streams[0], id: 2, name: "Kitchen", archived: false }] } as State); });

test("says how each field is changed", () => {
  expect(["title", "planned", "due", "estimate", "importance", "streams", "from", "score"].map((k) => taskCellKind(task(), k)))
    .toEqual(["text", "date", "date", "number", "choice", "choice", null, null]);
});

test("a title that goes to Asana with Sync to Asana isn't changed in a cell", () => {
  const asana = task({ source: "asana", syncs: [{ app: "Asana", how: "manual", fields: ["title", "source_notes"], what: "" }] });
  expect(taskCellKind(asana, "title")).toBeNull();
  expect(taskCellKind(task({ syncs: [{ app: "Home Assistant", how: "auto", fields: ["title"], what: "" }] }), "title")).toBe("text");
});

test("each field saves the right change", () => {
  expect(taskCellChange("planned", "")).toEqual({ planned_day: null, planned_week: null });
  expect(taskCellChange("planned", "2026-12-30")).toEqual({ planned_day: "2026-12-30" });
  expect(taskCellChange("estimate", "45")).toEqual({ estimate: 45 });
  expect(taskCellChange("estimate", "")).toEqual({ estimate: null });
  expect(taskCellChange("importance", "high")).toEqual({ importance: "high" });
  expect(taskCellChange("due", "")).toEqual({ due: null });
});

test("choices: importance, and the streams it can move to", () => {
  expect(taskCellChoices("importance")?.map(([v]) => v)).toEqual(["critical", "high", "normal", "low"]);
  expect(taskCellChoices("streams")).toEqual([["1", "Garden"], ["2", "Kitchen"]]);
  expect(taskCellValue(task(), "streams")).toBe("1");
  expect(taskCellValue(task(), "planned")).toBe("2026-12-28");
});

const OWN = [{ key: "x_cost", label: "Cost", type: "number" }, { key: "x_stage", label: "Stage", type: "select", choices: ["Asked", "Quoted"] },
  { key: "x_by", label: "Quote by", type: "date" }, { key: "x_who", label: "Supplier", type: "text" }, { key: "x_quote", label: "Quote", type: "url" }];

test("your own fields are changed in cells by their type, and save into the task's fields", () => {
  setState({ ...sample, task_fields: OWN } as State);
  const t = task({ fields: { x_cost: 1250, x_stage: "Quoted" } });
  expect(["x_cost", "x_stage", "x_by", "x_who", "x_quote", "x_gone"].map((k) => taskCellKind(t, k))).toEqual(["number", "choice", "date", "text", "text", null]);
  expect(taskCellChoices("x_stage")).toEqual([["Asked", "Asked"], ["Quoted", "Quoted"]]);
  expect([taskCellValue(t, "x_cost"), taskCellValue(t, "x_stage"), taskCellValue(t, "x_by")]).toEqual(["1250", "Quoted", ""]);
  expect(taskCellChange("x_cost", "40")).toEqual({ fields: { x_cost: 40 } });
  expect(taskCellChange("x_cost", "")).toEqual({ fields: { x_cost: null } });
  expect(taskCellChange("x_who", "Bunnings")).toEqual({ fields: { x_who: "Bunnings" } });
});
