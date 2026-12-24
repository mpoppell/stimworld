/** A made-up look at what Asana would bring in, for the components that show it. */
import type { AsanaPreview } from "../app/state/asana";

export const asanaPreview: AsanaPreview = {
  config: {
    enabled: true, workspace: null, all_open: false, modified_days: 14, due_days: 7, tag: "stimworld", cap: 150, high_at: 60, critical_at: null,
    default_stream: "work", project_streams: {}, show_fields: ["Team"], notes_fields: null, description: false,
    rules: [
      { field: "Score", on: true, sort: "high", at_least: 60, at_most: null, bring: [], leave: [], markers: {} },
      { field: "Stage", on: true, sort: "none", at_least: null, at_most: null, bring: ["Doing"], leave: ["Someday"], markers: { Doing: "in_progress" } },
      { field: "Size", on: false, sort: "none", at_least: null, at_most: null, bring: [], leave: [], markers: {} },
    ],
  },
  open: 40, bringing: 9, over_cap: 0, subtasks_inside: 2, by_reason: { recent: 4, due: 2, Score: 3 },
  projects: [{ gid: "77", name: "Launch", count: 3 }],
  fields: [
    { name: "Score", type: "number", used: 12, can_decide: true, min: 1, max: 90, values: [] },
    { name: "Stage", type: "enum", used: 20, can_decide: true, min: null, max: null, values: [{ name: "Doing", count: 5, in: 5 }, { name: "Someday", count: 9, in: 0 }] },
    { name: "Team", type: "enum", used: 8, can_decide: true, min: null, max: null, values: [{ name: "Web", count: 8, in: 2 }] },
    { name: "Next steps", type: "text", used: 3, can_decide: false, min: null, max: null, values: [] },
  ],
  sample: [{ title: "Fix the login", project: "Launch", modified: null, fields: [["Score", "80"]] }],
};
