import { expect, test } from "vitest";
import { tasks } from "../../gallery/sample";
import { accountName, canChange, full, level, pageFor } from "./access";
import { setState, S } from "./store";
import type { State } from "./types";

const as = (viewer: State["viewer"], accounts: State["accounts"] = []) => setState({ ...(S ?? ({} as State)), items: tasks, viewer, accounts } as State);

test("with no viewer (an older server) everything is allowed", () => {
  as(undefined);
  expect(level()).toBe("everything");
  expect(full()).toBe(true);
});

test("an Assigned account gets Today, Week and the Blueprint to look at, and Today for anything else", () => {
  as({ level: "assigned", user_id: "u-em", name: "Em" });
  expect(full()).toBe(false);
  expect(pageFor("week")).toBe("week");
  expect(pageFor("settings")).toBe("today");
  expect(pageFor("blueprint")).toBe("blueprint");  // Pops's decision, 25 Dec 2026: only what its tasks touch
  expect(pageFor("valley")).toBe("today");
});

test("an Assigned account may change only the tasks assigned to it", () => {
  as({ level: "assigned", user_id: "u-em", name: "Em" });
  expect(canChange({ ...tasks[0], assigned: ["u-em"] })).toBe(true);
  expect(canChange({ ...tasks[0], assigned: [] })).toBe(false);
  as({ level: "everything", user_id: "u-pops", name: "Pops" });
  expect(canChange(tasks[0])).toBe(true);
});

test("an account is called by its name, or its id when it has none", () => {
  as({ level: "everything", user_id: "u-pops", name: "Pops" }, [
    { user_id: "u-em", name: "Em", level: "assigned" }, { user_id: "u-x", name: "", level: "nothing" }]);
  expect(accountName("u-em")).toBe("Em");
  expect(accountName("u-x")).toBe("u-x");
});
