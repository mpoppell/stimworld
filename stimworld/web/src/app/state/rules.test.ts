import { expect, test } from "vitest";
import { sample } from "../../gallery/sample";
import { RULE_STARTS, ruleSentence } from "./rules";
import { setState } from "./store";

setState(sample);
const start = (name: string) => RULE_STARTS.find((s) => s.text === name)!.rule;

test("a rule in words", () => {
  expect(ruleSentence(start("Warranty reminder"))).toBe("When a warranty ends within 30 days, add “Warranty for {thing} ends {date}”, due the day it ends.");
  expect(ruleSentence({ ...start("Repeat a task"), match: { title: "Prune", where: 1 } })).toBe("When a task with “Prune” at Kitchen is completed, add the same task again, due 1 year later.");
  expect(ruleSentence(start("List things to sell"))).toBe("When something becomes To sell, add “List {thing} for sale”, due 3 days later.");
  expect(ruleSentence({ name: "", when: "task_done", match: {}, task: { title: "Tidy", in: 0, unit: "days" } })).toBe("When a task is completed, add “Tidy”, due that day.");
});
