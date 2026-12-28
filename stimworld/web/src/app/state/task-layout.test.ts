import { beforeEach, expect, test, vi } from "vitest";
import { sample } from "../../gallery/sample";
import * as api from "./api";
import { S, setState, ui } from "./store";
import { arrangeDraft, cancelArranging, DEFAULT_LAYOUT, filled, layoutNow, moveSection, placeSections, resetLayout, saveLayout, setShow, startArranging } from "./task-layout";
import type { Item, State } from "./types";

const task = (more: Partial<Item> = {}) => ({ ...sample.items[0], id: 4, description: "", checklist: [], fields: {}, streams: [], importance: "normal", planned_day: null, planned_week: null, repeat: null, connections: [], assigned: [], health: false, ...more }) as Item;
const keys = (l: { key: string }[]) => l.map((s) => s.key);

beforeEach(() => { setState({ ...sample } as State); cancelArranging(); });

test("your own layout, else everyone's, else the first one", () => {
  expect(keys(layoutNow())).toEqual(keys(DEFAULT_LAYOUT));
  setState({ ...sample, task_layout: { everyone: [{ key: "planned", show: "always" }], mine: null } } as unknown as State);
  expect(keys(layoutNow())[0]).toBe("planned");
  expect(layoutNow()).toHaveLength(DEFAULT_LAYOUT.length);  // a section it didn't name still shows, at the end
  setState({ ...sample, task_layout: { everyone: [{ key: "planned", show: "always" }], mine: [{ key: "files", show: "always" }] } } as unknown as State);
  expect(keys(layoutNow())[0]).toBe("files");
});

test("when filled: a section shows once it has something in it; tucked ones go under More details", () => {
  expect([filled(task(), "notes"), filled(task({ description: "x" }), "notes"), filled(task({ checklist: [{ id: "a", text: "x", done: false }] }), "checklist"),
    filled(task({ importance: "high" }), "importance"), filled(task({ planned_week: "2027-01-04" }), "planned")]).toEqual([false, true, true, true, true]);
  const layout = [{ key: "notes", show: "filled" }, { key: "planned", show: "always" }, { key: "files", show: "tucked" }, { key: "checklist", show: "filled" }] as const;
  const out = placeSections(task({ checklist: [{ id: "a", text: "x", done: false }] }), [...layout], ["notes", "planned", "files", "checklist"]);
  expect(out).toEqual({ shown: ["planned", "checklist"], tucked: ["notes", "files"] });
  expect(placeSections(task(), [...layout], ["planned"])).toEqual({ shown: ["planned"], tucked: [] });  // only what this account has
});

test("arranging: move, choose how each shows, then save for you or for everyone, or go back to everyone's", async () => {
  const call = vi.spyOn(api, "act").mockResolvedValue({});
  startArranging();
  expect(ui.arranging).toBe(true);
  moveSection(1, -1);
  setShow("files", "tucked");
  expect(keys(arrangeDraft()).slice(0, 2)).toEqual(["checklist", "notes"]);
  await saveLayout(false);
  await saveLayout(true);
  await resetLayout();
  expect(call.mock.calls.map((c) => [c[0], c[1], (c[2] as { everyone?: boolean } | undefined)?.everyone])).toEqual([
    ["PUT", "api/task-layout", false], ["PUT", "api/task-layout", true], ["DELETE", "api/task-layout", undefined]]);
  expect((call.mock.calls[0][2] as { layout: { key: string; show: string }[] }).layout.find((s) => s.key === "files")?.show).toBe("tucked");
  expect(ui.arranging).toBe(false);
  expect(S).toBeTruthy();
});
