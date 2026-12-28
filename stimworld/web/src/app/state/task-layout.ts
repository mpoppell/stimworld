/* task-layout (state)
   For: the open task's sections in order and when each shows (always, when filled, or tucked under More sections), and arranging them.
   Remember: your own layout wins, then everyone's, then the first one; the server keeps both (app/task_layout.py) and only Everything accounts save everyone's.
   A layout always ends up holding every section once, so one added later still shows. */
import { act } from "./api";
import { filesFor } from "./files";
import { changed, S, ui } from "./store";
import type { Item } from "./types";

export type Show = "always" | "filled" | "tucked";
export type SectionKey = "notes" | "checklist" | "fields" | "streams" | "importance" | "planned" | "repeat" | "connections" | "files" | "access" | "more";
export type Section = { key: SectionKey; show: Show };

export const SECTION_NAMES: Record<SectionKey, string> = {
  notes: "Notes", checklist: "Checklist", fields: "Fields", streams: "Streams", importance: "Importance", planned: "Planned for", repeat: "Repeat",
  connections: "Connections", files: "Files", access: "Who can see it", more: "More (estimate, due, reminders)",
};
export const SHOWS: [Show, string][] = [["always", "Always"], ["filled", "When filled"], ["tucked", "Tucked away"]];
export const DEFAULT_LAYOUT: Section[] = (Object.keys(SECTION_NAMES) as SectionKey[]).map((key) => ({ key, show: "always" }));

const complete = (layout: readonly Section[]): Section[] => {
  const seen = new Set<string>(), out: Section[] = [];
  for (const s of layout) if (s.key in SECTION_NAMES && !seen.has(s.key)) { seen.add(s.key); out.push({ key: s.key, show: s.show }); }
  return [...out, ...DEFAULT_LAYOUT.filter((s) => !seen.has(s.key))];
};
type Layouts = { everyone?: Section[] | null; mine?: Section[] | null };
const layouts = (): Layouts => ((S as unknown as { task_layout?: Layouts } | null)?.task_layout ?? {});

export const layoutNow = (): Section[] => complete(layouts().mine ?? layouts().everyone ?? DEFAULT_LAYOUT);
export const hasOwnLayout = () => Boolean(layouts().mine);

/** Whether a section has something in it, for "When filled". */
export function filled(item: Item, key: SectionKey): boolean {
  switch (key) {
    case "notes": return Boolean(item.description?.trim());
    case "checklist": return (item.checklist ?? []).length > 0;
    case "fields": return Object.keys(item.fields ?? {}).length > 0;
    case "streams": return (item.streams ?? []).length > 0;
    case "importance": return item.importance !== "normal";
    case "planned": return Boolean(item.planned_day || item.planned_week);
    case "repeat": return Boolean(item.repeat);
    case "connections": return (item.connections ?? []).length > 0;
    case "files": return filesFor(`task:${item.id}`).length > 0;
    case "access": return (item.assigned ?? []).length > 0 || Boolean(item.health);
    default: return true;
  }
}

/** Which of the sections this account has go in the task, in order, and which are tucked under More sections. */
export function placeSections(item: Item, layout: readonly Section[], has: readonly SectionKey[]): { shown: SectionKey[]; tucked: SectionKey[] } {
  const shown: SectionKey[] = [], tucked: SectionKey[] = [];
  for (const s of layout) {
    if (!has.includes(s.key)) continue;
    (s.show === "always" || (s.show === "filled" && filled(item, s.key)) ? shown : tucked).push(s.key);
  }
  return { shown, tucked };
}

let draft: Section[] = [];
export const arrangeDraft = () => draft;
export function startArranging() { draft = layoutNow(); ui.arranging = true; changed(); }
export function cancelArranging() { draft = []; ui.arranging = false; changed(); }
export function moveSection(index: number, by: number) {
  const to = index + by;
  if (to < 0 || to >= draft.length) return;
  const next = [...draft], [one] = next.splice(index, 1);
  next.splice(to, 0, one);
  draft = next; changed();
}
export function setShow(key: SectionKey, show: Show) { draft = draft.map((s) => (s.key === key ? { ...s, show } : s)); changed(); }

export async function saveLayout(everyone: boolean) {
  await act("PUT", "api/task-layout", { layout: draft, everyone }, everyone ? "Saved as everyone's layout" : "Saved your layout");
  cancelArranging();
}
/** Back to everyone's layout. */
export async function resetLayout() {
  await act("DELETE", "api/task-layout", undefined, "Back to everyone's layout");
  cancelArranging();
}
