/* floor-map (state)
   For: the rooms on the Floor Map app's map, and which one a place or thing is in.
   Remember: a place joins the map through its "Room on the floor map" detail. */
import { thingById } from "./things";

export const MAP_ROOMS = [
  ["garage", "Garage"], ["wc", "WC"], ["laundry", "Laundry"], ["kitchen", "Kitchen"], ["lounge", "Lounge and meals"],
  ["bath", "Bathroom"], ["hall", "Landing"], ["cosy", "Cosy"], ["bedroom", "Bedroom"],
] as const;

/** Its own room, or that of the nearest place it's in that has one. */
export function mapRoomOf(id: number): string | null {
  for (let t = thingById(id), depth = 0; t && depth < 20; t = thingById(t.parent_id), depth++) if (t.details?.map_room) return String(t.details.map_room);
  return null;
}
