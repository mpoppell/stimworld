import { beforeEach, expect, test, vi } from "vitest";
import { sample } from "../../gallery/sample";
import * as api from "./api";
import { setState } from "./store";
import { fieldsFilled, saveTaskField, taskFieldDefs } from "./task-fields";
import type { Item, State } from "./types";

beforeEach(() => {
  setState({ ...sample, task_fields: [{ key: "x_cost", label: "Cost", type: "number" }, { key: "x_stage", label: "Stage", type: "select", choices: ["Asked", "Quoted"] },
    { key: "x_notes", label: "Supplier notes", type: "longtext" }] } as State);
});

test("each of your fields is drawn like a Blueprint detail, a choice with a way to clear it", () => {
  expect(taskFieldDefs()).toEqual([
    { key: "x_cost", name: "Cost", type: "number" },
    { key: "x_stage", name: "Stage", type: "select", choices: [["", "—"], ["Asked", "Asked"], ["Quoted", "Quoted"]] },
    { key: "x_notes", name: "Supplier notes", type: "longtext", rows: 3 },
  ]);
});

test("a value is saved on its own, and an empty one clears it", () => {
  const act = vi.spyOn(api, "act").mockResolvedValue({});
  const task = { ...sample.items[0], id: 9 } as Item;
  saveTaskField(task, "x_cost")("40");
  saveTaskField(task, "x_stage")(null);
  expect(act.mock.calls.map((c) => [c[1], c[2]])).toEqual([["api/items/9", { fields: { x_cost: "40" } }], ["api/items/9", { fields: { x_stage: null } }]]);
});

test("says how many are filled in", () => {
  expect(fieldsFilled({ ...sample.items[0], fields: { x_cost: 0, x_gone: "kept, hidden" } } as Item)).toBe("1 of 3");
});
