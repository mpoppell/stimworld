/* table-filters (state)
   For: the ways to filter a column of the Blueprint's table, whether a value passes, and saying a filter in words.
   Remember: numbers and dates typed into details are kept as text, so they're read as what the column says they are. */
import { addDays, shortDate, todayIso } from "./dates";
import type { Dict } from "./types";

export type ColumnType = "text" | "longtext" | "url" | "number" | "date" | "choice";
export type Filter = { op: string; value?: string; values?: string[] };
type Way = readonly [op: string, text: string];

const EMPTY: Way[] = [["empty", "is empty"], ["not_empty", "isn't empty"]];
const WAYS = {
  text: [["contains", "contains"], ["not_contains", "doesn't contain"], ["is", "is"], ...EMPTY],
  number: [["eq", "="], ["ne", "≠"], ["gt", ">"], ["lt", "<"], ["gte", "≥"], ["lte", "≤"], ...EMPTY],
  date: [["is", "is"], ["before", "is before"], ["after", "is after"], ["next", "within the next … days"], ["past", "has passed"], ...EMPTY],
  choice: [["any", "is any of"], ["none", "is none of"], ...EMPTY],
} satisfies Record<string, Way[]>;

/** Text, long text and links all filter the same way. */
const kindOf = (type: ColumnType) => (type === "number" || type === "date" || type === "choice" ? type : "text");
export const filterWays = (type: ColumnType): Way[] => WAYS[kindOf(type)];
/** Whether a filter says it all by itself, such as "is empty". */
export const needsNothing = (op: string) => ["empty", "not_empty", "past"].includes(op);

export function passes(value: unknown, type: ColumnType, f: Filter): boolean {
  const empty = value === "" || value === null || value === undefined, wanted = String(f.value ?? "");
  if (f.op === "empty") return empty;
  if (f.op === "not_empty") return !empty;
  const kind = kindOf(type);
  if (kind === "choice") return (f.values ?? []).includes(String(value)) === (f.op === "any");
  if (kind === "number") {
    if (empty) return f.op === "ne";
    const a = Number(value), b = Number(wanted);
    return ({ eq: a === b, ne: a !== b, gt: a > b, lt: a < b, gte: a >= b, lte: a <= b } as Dict<boolean>)[f.op];
  }
  if (kind === "date") {
    if (empty) return false;
    const day = String(value).slice(0, 10), today = todayIso();
    if (f.op === "next") return day >= today && day <= addDays(today, Number(wanted) || 0);
    return ({ past: day < today, is: day === wanted, before: day < wanted, after: day > wanted } as Dict<boolean>)[f.op];
  }
  const a = String(value ?? "").toLowerCase(), b = wanted.toLowerCase();
  return ({ contains: a.includes(b), not_contains: !a.includes(b), is: a === b } as Dict<boolean>)[f.op];
}

/** Such as "Cost ($) > 100". */
export function filterText(column: string, type: ColumnType, f: Filter): string {
  const way = filterWays(type).find(([op]) => op === f.op)?.[1] ?? f.op;
  if (needsNothing(f.op)) return `${column} ${way}`;
  if (f.op === "next") return `${column} within ${f.value} days`;
  if (f.values) return `${column} ${way} ${f.values.join(", ")}`;
  return `${column} ${way} ${type === "date" && f.value ? shortDate(f.value) : f.value}`;
}
