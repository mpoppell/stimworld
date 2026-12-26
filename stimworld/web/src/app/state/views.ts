/* views (state)
   For: saved views: a named way of looking at a page, kept in Stimworld for every device. Each page gives how to read and set what's on screen.
   Remember: a view counts as changed when what's on screen no longer matches it, so the order things are put in `now()` matters. */
import { act } from "./api";
import { changed, ui } from "./store";
import type { Dict } from "./types";

export type View = { id: string; name: string; setup?: Dict<unknown> };
export type ViewsModel = {
  list(): View[];
  current(): View | undefined;
  changed(view: View): boolean;
  show(view: View): void;
  leave(): void;
  save(name: string): Promise<void>;
  update(view: View): Promise<unknown>;
  rename(view: View): void;
  remove(view: View): void;
  /** A word beside each view in the menu, such as how it's shown. */
  note(view: View): string;
  /** What the menu says when there are none yet. */
  hint: string;
};

type Page = {
  /** Where the page keeps the view it's in. */
  idKey: "bpViewId" | "taskViewId";
  /** The routes to save to, such as "api/task-views". */
  route: string;
  list(): View[];
  now(): Dict<unknown>;
  apply(setup: Dict<unknown>): void;
  note(view: View): string;
  hint: string;
};

export function makeViews(page: Page): ViewsModel {
  const { idKey, route } = page;
  const current = () => page.list().find((v) => v.id === ui[idKey]);
  return {
    list: page.list, current, note: page.note, hint: page.hint,
    changed: (view) => JSON.stringify(view.setup ?? {}) !== JSON.stringify(page.now()),
    show(view) { ui[idKey] = view.id; page.apply(view.setup ?? {}); changed(); },
    leave() { ui[idKey] = null; changed(); },
    async save(name) {
      const made = await act("POST", route, { name, setup: page.now() }, `Saved ${name}`);
      if (made?.view) { ui[idKey] = made.view.id; changed(); }
    },
    update: (view) => act("PATCH", `${route}/${view.id}`, { setup: page.now() }, `Updated ${view.name}`),
    rename(view) {
      const name = prompt("New name for this view", view.name)?.trim();
      if (name) void act("PATCH", `${route}/${view.id}`, { name }, "Renamed");
    },
    remove(view) {
      if (!confirm(`Delete the view ${view.name}?`)) return;
      if (ui[idKey] === view.id) ui[idKey] = null;
      void act("DELETE", `${route}/${view.id}`, undefined, `Deleted ${view.name}`);
    },
  };
}
