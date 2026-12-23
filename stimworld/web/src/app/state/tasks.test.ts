import { afterEach, expect, test, vi } from "vitest";
import { setState } from "./store";
import { completeTask, originalLink } from "./tasks";
import { getToast } from "./toast";
import type { Item, State } from "./types";

const item = (more: Partial<Item>) => ({ id: 1, title: "Paint", source: "manual", link: null, link_app: null, todo_entity: null, ...more }) as Item;
afterEach(() => { vi.unstubAllGlobals(); });

test("a task links to where it came from, in the right window", () => {
  expect(originalLink(item({}))).toBeNull();
  expect(originalLink(item({ source: "asana", link: "https://app.asana.com/1" }))).toMatchObject({ label: "Open in Asana", target: "_blank" });
  expect(originalLink(item({ link: "/wellbeing", link_app: "Wellbeing" }))).toMatchObject({ label: "Open in Wellbeing", target: "_top" });
  expect(originalLink(item({ source: "ha_todo", todo_entity: "todo.home" }))).toMatchObject({ href: "/todo?entity_id=todo.home", target: "_top" });
  expect(originalLink(item({ link: "javascript:alert(1)" }))).toBeNull();
});

test("finishing the last subtask offers to finish the bigger task", async () => {
  const child = item({ id: 2, title: "Prime", connections: [{ kind: "parent", other: 1 }] as Item["connections"] });
  const parent = item({ status: "open", subtask_progress: { done: 2, total: 2 } });
  const after = { now: new Date().toISOString(), today: "2026-12-07", items: [parent] } as State;
  setState(after);
  const asked: string[] = [];
  vi.stubGlobal("fetch", async (path: string) => { asked.push(path); return { ok: true, json: async () => after }; });
  await completeTask(child);
  expect(getToast().text).toBe("That was the last subtask of Paint");
  getToast().action![1]();
  expect(asked).toEqual(["api/items/2/complete", "api/items/1/complete"]);
});
