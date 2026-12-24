/* rules (state)
   For: rules that add a task when something happens, such as a warranty about to end: some to start from, and saying one in words.
   Remember: the server runs them (app/rules.py). Each adds a task once per occasion. */
import { THING_STATUS, thingById } from "./things";

export type Rule = {
  id?: number;
  on?: boolean;
  name: string;
  when: "warranty" | "task_done" | "lent" | "status";
  days_before?: number;
  match?: { title?: string; status?: string; where?: number | null };
  task: { title?: string; in?: number; unit?: string; copy?: boolean; stream?: number | null; importance?: string };
};

export const RULE_WHEN = [["warranty", "A warranty is about to end"], ["task_done", "A task is completed"], ["lent", "Something is lent"],
  ["status", "A thing's status changes"]] as const;
export const RULE_UNITS = [["days", "Days"], ["weeks", "Weeks"], ["months", "Months"], ["years", "Years"]] as const;

export const RULE_STARTS: { text: string; rule: Rule }[] = [
  { text: "Warranty reminder", rule: { name: "Warranty reminder", when: "warranty", days_before: 30, task: { title: "Warranty for {thing} ends {date}", in: 0, unit: "days", importance: "high" } } },
  { text: "Repeat a task", rule: { name: "Repeat yearly", when: "task_done", match: { title: "Prune" }, task: { copy: true, in: 1, unit: "years" } } },
  { text: "Get lent things back", rule: { name: "Get it back", when: "lent", task: { title: "Get {thing} back from {person}", in: 2, unit: "weeks" } } },
  { text: "List things to sell", rule: { name: "Selling", when: "status", match: { status: "sell" }, task: { title: "List {thing} for sale", in: 3, unit: "days" } } },
  { text: "Start from scratch", rule: { name: "", when: "task_done", match: {}, task: { title: "", in: 0, unit: "days" } } },
];

export function ruleSentence({ when, match = {}, task, days_before: days = 30 }: Rule): string {
  const place = thingById(match.where), at = place ? ` at ${place.name}` : "";
  const start = {
    warranty: `When a warranty${at} ends within ${days} days`,
    task_done: `When a task${match.title ? ` with “${match.title}”` : ""}${at} is completed`,
    lent: `When something${at} is lent`,
    status: `When something${at} becomes ${THING_STATUS[match.status ?? ""] ?? "…"}`,
  }[when];
  const n = Number(task.in) || 0, unit = task.unit ?? "days";
  const due = n ? `due ${n} ${n === 1 ? unit.replace(/s$/, "") : unit} later` : when === "warranty" ? "due the day it ends" : "due that day";
  return `${start}, add ${task.copy ? "the same task again" : `“${task.title ?? ""}”`}, ${due}.`;
}
