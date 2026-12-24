/* plan (organism)
   For: your house's floor plan: rooms, walls and devices, in metres.
   Remember: it's measured from the real plan. */
import type { Device } from "../../world/types";
import { PAL } from "../../atoms/palette";

/* your house: unit 1's two floors, from the real floor plan, with the lights and devices in each room
   Everything is in metres, measured off the plan (its top-left outside corner is 0,0; x runs right, z runs down the page).
   Devices carry their real Home Assistant entity ids, so the live version can bind straight to them; the states here
   are a sample. One builder makes both the little townhouse in the valley (full walls and a roof) and the cutaway
   dollhouse you open from its card (walls cut to waist height, both floors side by side). */

  export const OUTER = 0.2, INNER = 0.12, FLOOR_H = 2.7;
export const ROOMS = [
  // ground floor
  { id: "garage", name: "Garage", f: 0, r: [[0.13, 0.13, 3.53, 6.9]], floor: PAL.grey65 },
  { id: "wc", name: "WC", f: 0, r: [[3.68, 0.13, 5.43, 0.98]], floor: PAL.grey31 },
  { id: "laundry", name: "Laundry", f: 0, r: [[3.68, 1.08, 5.43, 3.15]], floor: PAL.grey31, area: "Laundry" },
  { id: "kitchen", name: "Kitchen", f: 0, r: [[5.53, 0.13, 8.1, 3.2]], floor: PAL.sienna, area: "Kitchen" },
  { id: "lounge", name: "Lounge and meals", f: 0, r: [[3.68, 3.2, 8.1, 6.7], [4.9, 6.7, 8.1, 7.0]], floor: PAL.sienna, area: "Lounge" },
  // first floor
  { id: "bath", name: "Bathroom", f: 1, r: [[0.13, 0.13, 2.5, 2.5]], floor: PAL.grey89 },
  { id: "hall", name: "Landing", f: 1, r: [[2.6, 0.13, 4.77, 1.55]], floor: PAL.silver },
  { id: "cosy", name: "Cosy", f: 1, r: [[0.13, 2.6, 3.55, 6.93], [2.6, 1.65, 3.55, 2.6]], floor: PAL.silver, area: "Cosy" },
  { id: "bedroom", name: "Bedroom", f: 1, r: [[4.87, 0.13, 8.1, 5.13]], floor: PAL.silver, area: "Bedroom" },
];
// walls: centrelines [x1, z1, x2, z2, exterior?, openings along the wall in metres from its start: [from, to, kind]]
export const HOUSE_WALLS: [number, number, number, number, 0 | 1, [number, number, string][]][][] = [
  [ // ground
    [0, 0.07, 8.2, 0.07, 1, []], [8.2, 0.07, 8.2, 7.08, 1, [[2.2, 6.9, "glass"]]], [8.2, 7.08, 4.83, 7.08, 1, [[1.05, 2.31, "win"]]],
    [4.83, 7.08, 4.83, 6.75, 1, []], [4.83, 6.75, 3.6, 6.75, 1, [[0.2, 0.98, "door"]]], [3.6, 6.98, 0.07, 6.98, 1, [[0.57, 3.37, "garage"]]],
    [0.07, 6.98, 0.07, 0.07, 1, []], [3.6, 0.07, 3.6, 6.98, 0, [[1.25, 2.05, "door"]]], [5.48, 0.07, 5.48, 3.2, 0, [[0.2, 0.85, "door"], [1.4, 2.3, "door"]]],
    [3.6, 1.03, 5.48, 1.03, 0, []], [3.6, 3.2, 5.48, 3.2, 0, []],
  ],
  [ // first floor
    [0, 0.07, 8.2, 0.07, 1, []], [8.2, 0.07, 8.2, 5.2, 1, []], [8.2, 5.2, 4.82, 5.2, 1, [[0.51, 3.04, "win"]]], [4.82, 5.2, 4.82, 7.0, 1, []],
    [4.82, 7.0, 0.07, 7.0, 1, [[1.5, 3.77, "win"]]], [0.07, 7.0, 0.07, 0.07, 1, [[3.53, 4.37, "win"], [5.64, 6.17, "win"]]],
    [0.07, 2.55, 2.55, 2.55, 0, []], [2.55, 0.07, 2.55, 2.55, 0, [[0.45, 1.3, "door"]]], [2.55, 1.6, 3.6, 1.6, 0, [[0.13, 0.92, "door"]]],
    [3.6, 1.6, 3.6, 7.0, 0, [[3.7, 5.3, "door"]]], [4.82, 0.07, 4.82, 5.2, 0, [[0.15, 1.0, "door"]]], [3.6, 5.2, 4.82, 5.2, 0, []],
  ],
];
// devices: real entity ids and names, placed where they are in the house ([x, z, height in metres])
export const DEVICES: Device[] = [
  { id: "light.plant_lights", name: "Plant Lights", kind: "grow", room: "lounge", at: [7.3, 6.6, 0], on: true, tint: PAL.liliac, group: ["light.plant_light_2", "light.plant_light_1", "light.plant_light_3"] }, // the stand and its three heads, one group in Home Assistant
  { id: "climate.lounge_air_con", name: "Lounge Air Con", kind: "ac", room: "lounge", at: [7.25, 6.98, 2.35], face: [0, -1], on: true, mode: "heat_cool" },
  { id: "switch.sx1_powerpoint_socket_1", name: "Socket - Bass Amp", kind: "plug", room: "lounge", at: [5.55, 6.9, 0.25], face: [0, -1], on: false, guess: true },
  { id: "switch.wifi_5g", name: "TP-Link Deco (router)", kind: "router", room: "lounge", at: [7.8, 6.85, 1.95], face: [0, -1], on: true, guess: true },
  { id: "vacuum.dee", name: "Dee", kind: "vacuum", room: "lounge", at: [4.2, 3.55, 0], state: "docked" },
  { id: "media_player.echo_show", name: "echo show", kind: "screen", room: "kitchen", at: [5.88, 0.45, 1.84], cutY: 1.38, face: [0, 1], on: true },
  { id: "switch.dishwasher_power", name: "Dishwasher", kind: "dishwasher", room: "kitchen", at: [6.5, 0.45, 0.45], on: true, state: "running" },
  { id: "switch.smart_plug_mini_3", name: "Kitchen - Appliances - Smart Power Monitor", kind: "plug", room: "kitchen", at: [7.75, 1.6, 0.95], on: true },
  { id: "switch.smart_plug_mini_2", name: "Laundry - Dryer - Smart Power Monitor", kind: "dryer", room: "laundry", at: [4.0, 2.65, 1.3], face: [1, 0], on: false },
  { id: "media_player.the_echo_dot", name: "The Echo Dot", kind: "speaker", room: "garage", at: [2.95, 5.6, 0.78], guess: true },
  { id: "switch.smart_plug_mini_4", name: "Garage - Charger - Smart Power Monitor", kind: "plug", room: "garage", at: [3.1, 5.9, 0.78], on: true },
  { id: "sensor.sigen_plant_battery_state_of_charge", name: "Sigen battery and inverter", kind: "battery", room: "garage", at: [3.42, 6.3, 0], face: [-1, 0] },
  { id: "cover.garage_door", name: "Garage door", kind: "garagedoor", room: "garage", at: [1.8, 6.95, 0], state: "closed" },
  { id: "light.front_porch_light", name: "Porch Light", kind: "light", room: "out", at: [4.75, 6.95, 2.3], on: true, tint: PAL.wheat, outside: true },
  { id: "camera.doorbell", name: "Doorbell", kind: "camera", room: "out", at: [3.72, 6.86, 1.4] },
  { id: "camera.porch", name: "Porch camera", kind: "camera", room: "out", at: [0.25, 7.1, 2.4] },
  // upstairs
  { id: "light.bedroom_light_ceiling", name: "Bedroom Light", kind: "light", room: "bedroom", at: [6.45, 2.6, 2.4], on: false, tint: PAL.wheat },
  { id: "climate.bedroom_air_con", name: "Bedroom Air Con", kind: "ac", room: "bedroom", at: [8.08, 3.0, 2.2], face: [-1, 0], on: false, guess: true },
  { id: "climate.purifier_hot_cool_de_nox", name: "Dyson HP12", kind: "dyson", room: "bedroom", at: [7.65, 4.85, 0], on: false },
  { id: "media_player.google_mini_2", name: "Google Mini", kind: "speaker", room: "bedroom", at: [5.25, 4.85, 0.6], guess: true },
  { id: "light.study_light_colour", name: "Study light", kind: "light", room: "cosy", at: [1.8, 4.6, 2.4], on: true, tint: PAL.lavenderBlue },
  { id: "climate.cosy_air_con", also: "climate.study_air_con", name: "Cosy Air Con", kind: "ac", room: "cosy", at: [0.14, 5.4, 2.25], face: [1, 0], on: false },
  { id: "media_player.fire_tv_192_168_68_109", name: "Study Fire TV (projector)", kind: "screen", room: "cosy", at: [0.45, 3.0, 1.15], face: [1, 0], on: false },
  { id: "switch.spare_galaxy_projector_power", name: "Galaxy Projector", kind: "projector", room: "cosy", at: [0.45, 3.0, 1.35], on: false },
  { id: "switch.smart_plug_mini", name: "Study - Desk hub - Smart Power Monitor", kind: "plug", room: "cosy", at: [0.5, 4.9, 0.8], on: true },
  { id: "media_player.esp32_s3_box_3", name: "ESP32 S3 Box 3", kind: "screen", room: "cosy", at: [0.6, 6.0, 0.84], face: [1, 0], on: true, guess: true },
];
export const roomOf = (f: number, x: number, z: number) => ROOMS.find((R) => R.f === f && R.r.some(([a, b, c, d]) => x >= a && x <= c && z >= b && z <= d));
