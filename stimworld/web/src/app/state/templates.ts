/* templates (state)
   For: templates, a task with its subtasks made again: saving one from a task, using one around a start day, and changing or deleting one.
   Remember: the server keeps them (app/work/templates.py), and only Everything accounts have them. Days are offsets from the start day; null is unplanned. */
import { act } from "./api";
import { addDays } from "./dates";
import { S } from "./store";
import type { Item } from "./types";

export type TemplateTask = { key: string; title: string; offset: number | null; children: TemplateTask[]; description?: string; streams?: string[]; importance?: string; estimate?: number | null; checklist?: string[] };
export type Template = { id: string; name: string; root: TemplateTask };

export const templates = (): Template[] => ((S as unknown as { templates?: Template[] } | null)?.templates ?? []);

export function dayWords(offset: number | null): string {
  if (offset === null || offset === undefined) return "Not planned";
  if (offset === 0) return "On the day";
  const n = Math.abs(offset);
  return `${n} day${n === 1 ? "" : "s"} ${offset < 0 ? "before" : "after"}`;
}

export type TemplateRow = { key: string; title: string; depth: number; offset: number | null; day: string | null };
/** A template's tasks top-down, each with its depth and, given a start day, the day it would be planned for. */
export function templateRows(t: Template, start: string): TemplateRow[] {
  const out: TemplateRow[] = [];
  const walk = (n: TemplateTask, depth: number) => {
    out.push({ key: n.key, title: n.title, depth, offset: n.offset, day: start && n.offset !== null ? addDays(start, n.offset) : null });
    n.children.forEach((c) => walk(c, depth + 1));
  };
  walk(t.root, 0);
  return out;
}

export const saveAsTemplate = (item: Item) => act("POST", "api/templates", { from: item.id }, `Saved ${item.title} as a template`);
/** Make the template's tasks; gives the top task's id. */
export async function useTemplate(id: string, start: string): Promise<number | undefined> {
  const answer = await act("POST", `api/templates/${id}/use`, start ? { start } : {}, "Made from the template");
  return answer?.item?.id;
}
export const renameTemplate = (t: Template, name: string) => act("PATCH", `api/templates/${t.id}`, { name });
export const setOffset = (t: Template, key: string, days: string) =>
  act("PATCH", `api/templates/${t.id}`, { offsets: { [key]: days.trim() === "" ? null : Number(days) } });
export function removeTemplate(t: Template) {
  return act("DELETE", `api/templates/${t.id}`, undefined, `Deleted the ${t.name} template`);
}
