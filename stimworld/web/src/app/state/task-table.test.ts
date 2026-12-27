import { beforeEach, expect, test } from "vitest";
import { sample } from "../../gallery/sample";
import { dayName, shortDate } from "./dates";
import { dropZoneOf, taskColumns, taskGroups, taskRows, taskTable, taskValue } from "./task-table";
import { setState, ui } from "./store";
import type { Item, State } from "./types";

const task = (id: number, title: string, more: Partial<Item> = {}): Item => ({
  ...sample.items[0], id, key: `t${id}`, title, source: "local", status: "open", streams: [1], primary_stream_id: 1, contexts: ["home"], importance: "normal",
  planned_day: null, planned_week: null, due: null, estimate: null, source_estimate: null, connections: [], seconds: 0, source_score: null, syncs: [], ...more,
});
const tasks = [
  task(1, "Paint the fence", { planned_day: "2026-12-28", importance: "high", estimate: 60 }),
  task(2, "Quote for benchtop", { source: "asana", streams: [2], primary_stream_id: 2, contexts: ["work"], due: "2027-01-02", source_score: 7 }),
  task(3, "Buy primer", { planned_week: "2026-12-28" }),
  task(4, "Old job", { status: "done" }),
];
const titles = () => taskRows().map((t) => t.title);
const look = (more: object) => { ui.taskTable = { order: [], hidden: [], sort: { key: "order", dir: 1 }, group: "none", filters: {}, ...more }; };

beforeEach(() => {
  setState({ ...sample, items: tasks, context: { ...sample.context, context: "both" },
    streams: [{ ...sample.streams[0], id: 1, name: "Garden" }, { ...sample.streams[0], id: 2, name: "Kitchen reno" }] } as State);
  Object.assign(ui, { search: "" });
  look({});
});

test("its columns start with the task, pinned, and the rest can be hidden", () => {
  expect(taskColumns()[0]).toMatchObject({ key: "title", fixed: true });
  expect(taskColumns().map((c) => c.key)).toEqual(expect.arrayContaining(["planned", "due", "importance", "estimate", "from", "streams", "context", "score"]));
});

test("reads a task's values", () => {
  expect(["planned", "importance", "estimate", "from", "streams"].map((k) => taskValue(tasks[0], k))).toEqual(["2026-12-28", "High", 60, "Stimworld", "Garden"]);
  expect(["from", "context", "score", "due"].map((k) => taskValue(tasks[1], k))).toEqual(["Asana", "Work", 7, "2027-01-02"]);
});

test("shows open tasks unless a status filter asks for others, and follows the search", () => {
  expect(titles()).toEqual(["Paint the fence", "Quote for benchtop", "Buy primer"]);
  look({ filters: { status: { op: "any", values: ["Done"] } } });
  expect(titles()).toEqual(["Old job"]);
  look({});
  ui.search = "primer";
  expect(titles()).toEqual(["Buy primer"]);
});

test("sorts by a column, with the empty ones last", () => {
  look({ sort: { key: "estimate", dir: -1 } });
  expect(titles()).toEqual(["Paint the fence", "Quote for benchtop", "Buy primer"]);
  look({ sort: { key: "due", dir: 1 } });
  expect(titles()[0]).toBe("Quote for benchtop");
});

test("groups by main stream at first, and each group says where a dropped task goes", () => {
  ui.taskTable = undefined;
  const groups = taskGroups(taskRows());
  expect(groups.map((g) => [g.name, g.zone])).toEqual([["Garden", "stream:1"], ["Kitchen reno", "stream:2"]]);
});

test("grouped by planned, by importance, or by where it came from", () => {
  look({ group: "col:planned" });
  expect(taskGroups(taskRows()).map((g) => g.zone)).toEqual(["day:2026-12-28", "unplanned", "week:2026-12-28"]);
  look({ group: "col:importance" });
  expect(taskGroups(taskRows()).map((g) => [g.name, g.zone])).toEqual([["High", "importance:high"], ["Normal", "importance:normal"]]);
  look({ group: "col:from" });
  expect(taskGroups(taskRows()).every((g) => g.zone === undefined)).toBe(true);  // it can't be changed by a drop
  expect(dropZoneOf("col:from", tasks[0])).toBeUndefined();
});

test("is a table like the Blueprint's, with names kept on this device", () => {
  taskTable.rename(taskColumns().find((c) => c.key === "due")!, "Deadline");
  expect(taskColumns().find((c) => c.key === "due")).toMatchObject({ label: "Deadline", builtIn: "Due" });
  expect(taskTable.groupable(taskColumns()[0])).toBe(false);
});

test("a planned day's group is named once, as the rest of Stimworld names days", () => {
  look({ group: "col:planned" });
  expect(taskGroups(taskRows()).map((g) => g.name)).toEqual([dayName("2026-12-28"), "Not planned", `Week of ${shortDate("2026-12-28")}`]);
});

test("your own fields are columns too, which you can sort and filter by, and their names are shared", () => {
  setState({ ...sample, streams: [], items: [task(1, "Deck", { fields: { x_cost: 900 } }), task(2, "Gate", { fields: { x_cost: 120 } }), task(3, "Shed")],
    task_fields: [{ key: "x_cost", label: "Cost", type: "number" }, { key: "x_stage", label: "Stage", type: "select", choices: ["Asked", "Quoted"] }] } as State);
  look({ sort: { key: "x_cost", dir: 1 } });
  expect(taskColumns().filter((c) => c.own).map((c) => [c.key, c.label, c.type, c.choices])).toEqual([["x_cost", "Cost", "number", []], ["x_stage", "Stage", "choice", ["Asked", "Quoted"]]]);
  expect(titles()).toEqual(["Gate", "Deck", "Shed"]);
  expect(taskValue(task(1, "Deck", { fields: { x_cost: 900 } }), "x_cost")).toBe(900);
  expect(taskTable.ownFields).toBe("api/task-fields");
});
