import { expect, test } from "vitest";
import { fromQuery, toQuery } from "./address";

const look = { order: [], hidden: [], sort: { key: "order", dir: 1 as const }, group: "col:streams", filters: {}, labels: {} };
const saved = { search: "", table: look };

test("a setup becomes a short query and comes back", () => {
  const setup = { search: "tile", table: { ...look, group: "col:planned", sort: { key: "due", dir: 1 as const }, filters: { from: { op: "any", values: ["Asana"] } } } };
  const query = toQuery(setup, saved);
  expect(query).toBe("group=col%3Aplanned&sort=due%3A1&q=tile&f.from=Asana");
  expect(fromQuery(query, saved, "tasks")).toEqual(setup);
});

test("a filter with a way of its own keeps it", () => {
  const setup = { ...saved, table: { ...look, filters: { due: { op: "before", value: "2027-01-01" } } } };
  expect(toQuery(setup, saved)).toBe("f.due=before%3A2027-01-01");
  expect(fromQuery("f.due=before:2027-01-01", saved, "tasks")).toEqual(setup);
});

test("a bad query is ignored", () => {
  expect(fromQuery("sort=zzz&f.nope=x&group=wat&f.due=sideways:1", saved, "tasks")).toEqual(saved);
});

test("nothing changed is no query", () => {
  expect(toQuery(saved, saved)).toBe("");
});

test("a things view keeps its mode", () => {
  const things = { mode: "tree", wish: false, search: "", table: { ...look, group: "room", sort: { key: "where", dir: 1 as const } } };
  expect(fromQuery("mode=map", things, "things")).toEqual({ ...things, mode: "map" });
  expect(fromQuery("mode=moon", things, "things")).toEqual(things);
});
