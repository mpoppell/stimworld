import { asanaPreview } from "./asana";

/** Stands in for the server, since the gallery has none. Changes do nothing. */
const kitchen = { kind: "thing", id: 1, title: "Kitchen" };
const tea = { kind: "meeting", id: 1, title: "Tea with Sam", sub: "Not booked yet" };
const paint = { kind: "task", id: 2, title: "Order the paint", sub: "Due tomorrow" };

const choices = {
  todo: [{ entity_id: "todo.house", name: "House" }], notify: ["notify.mobile_app_phone"], zones: ["Office"],
  person: [{ entity_id: "person.sam", name: "Sam" }], calendar: [{ entity_id: "calendar.home", name: "Home" }],
};

const ANSWERS: [start: string, answer: unknown][] = [
  ["api/ha/options", choices],
  ["api/asana/preview", asanaPreview],
  ["api/email/bridge-script", { script: "// The script goes here" }],
  ["api/archive", []],
  ["api/activity", []],
  ["api/connect/search", { results: [paint, kitchen, tea], create: [{ new: "task", title: "Something new" }] }],
  ["api/meetings/", {
    meeting: { ...tea, series_key: null }, suggestions: [],
    connections: [{ id: 1, kind: "where", label: "Where", other: kitchen }, { id: 2, kind: "leads_to", label: "Led to by", other: paint }],
  }],
  ["api/outline/thing", { top: kitchen, groups: [{ label: "Tasks here", count: 1, rows: [{ end: paint, inside: 0, shown_above: true }] }] }],
  ["api/outline/", { top: paint, groups: [{ label: "Where", count: 1, rows: [{ end: kitchen, inside: 1, shown_above: false }] }] }],
];

window.fetch = async (path) => Response.json(ANSWERS.find(([start]) => String(path).startsWith(start))?.[1] ?? {});
