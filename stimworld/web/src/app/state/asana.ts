/* asana (state)
   For: choosing which Asana tasks come in: trying changes out, seeing what they'd bring, then saving them.
   Remember: a change is only a draft until saveAsana. Asana itself isn't asked: the server counts tasks it has already read. */
import { act, api } from "./api";
import type { AsanaField, FieldRule } from "./asana-rules";
import { changed, ui } from "./store";
import { toast } from "./toast";
import type { Dict } from "./types";

export type AsanaChoices = {
  enabled: boolean; workspace: string | null; rules: FieldRule[]; all_open: boolean; modified_days: number | null; due_days: number | null; tag: string; cap: number | null;
  high_at: number | null; critical_at: number | null; default_stream: string; project_streams: Dict<string>; show_fields: string[]; notes_fields: string[] | null; description: boolean;
};
export type AsanaPreview = {
  config: AsanaChoices; suggest?: { rules?: FieldRule[] }; open: number; bringing: number; over_cap: number; subtasks_inside: number; by_reason: Dict<number>;
  projects: { gid: string; name: string; count: number }[]; fields: AsanaField[];
  sample: { title: string; project: string; modified: string | null; fields: [name: string, value: string][] }[];
};

/** What these choices would bring in. */
export const askPreview = (choices: Partial<AsanaChoices>): Promise<AsanaPreview> => api("POST", "api/asana/preview", choices);

let timer: ReturnType<typeof setTimeout> | undefined, asked = 0;
/** Count again, a moment after the last change. */
export function refreshPreview(wait = 250): void {
  const mine = ++asked;
  clearTimeout(timer);
  ui.asana.loading = true;
  timer = setTimeout(async () => {
    try {
      const preview = await askPreview(ui.asana.draft);
      if (mine === asked) ui.asana.preview = preview;
    } catch (err) { toast((err as Error).message, { error: true }); }
    if (mine === asked) { ui.asana.loading = false; changed(); }
  }, wait);
}
export function draftAsana(changes: Partial<AsanaChoices>): void {
  Object.assign(ui.asana.draft, changes);
  changed();
  refreshPreview();
}
export async function saveAsana(more: { enabled?: boolean } = {}): Promise<void> {
  const said = more.enabled === true ? "Asana is on: your slice is coming in" : more.enabled === false ? "Asana is off: its tasks have left your lists" : "Saved";
  await act("PATCH", "api/settings", { asana: { ...ui.asana.draft, ...more } }, said);
  ui.asana.draft = {};
  refreshPreview(0);
}
export const disconnectAsana = (): Promise<any> => act("DELETE", "api/asana/token");
