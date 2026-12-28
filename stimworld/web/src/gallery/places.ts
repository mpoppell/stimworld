/** Made-up places in the valley, for the cards about them. */
import { Group } from "three";
import { RECLAIMED } from "../valley/world/reclaim";
import type { BuiltRuin, Place, Struct } from "../valley/world/types";

export const struct = (state: string, more: Partial<Struct> = {}): Struct => ({ key: "sample", x: 0, z: 0, ry: 0, original: [], state, built: null, lot: null, ...more });

export const clinic: Place = {
  group: new Group(), kind: "Wellbeing", title: "The clinic", doses: true, body: () => [["Taken today", "1 of 3"], ["Running low", "Fish oil"]],
  note: "It grows with how steadily doses are taken.", link: { label: "Open the tracker", href: "https://example.com/tracker" },
};
let tier = 2;
export const store: Place = {
  group: new Group(), kind: "Storage", title: "Supplies", body: () => [["To build with", 40]], note: "Each task you finish earns some.",
  tiers: { get: () => tier, set: (n: number) => { tier = n || 2; }, previewing: () => tier !== 2 },
};
const built = { R: { label: "Old depot", floors: 2, key: "ruin:sample" } } as BuiltRuin;
RECLAIMED.add("ruin:sample-reclaimed");
export const ruin: Place = { group: new Group(), title: "Old depot", ruin: built, struct: struct("standing") };
export const reclaimed: Place = { group: new Group(), title: "Old depot", ruin: { ...built, R: { ...built.R, key: "ruin:sample-reclaimed" } } };
export const cleared: Place = { group: new Group(), title: "Old depot", struct: struct("cleared") };
export const rebuilt: Place = { group: new Group(), title: "Old depot", struct: struct("cabin") };
