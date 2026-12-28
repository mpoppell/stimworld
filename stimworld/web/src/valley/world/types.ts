/* types (world)
   For: the shapes of the valley's data, so every file can say what it takes and gives.
   Remember: add a line of explanation to anything new. */
import * as THREE from "three";

/** A spot on the map, from above: across, then along the valley. */
export type Spot = [number, number];
/** A spot in the world: across, up, along. */
export type Spot3 = [number, number, number];
export type Model = THREE.Object3D;
/** Gives a face a colour from where it is and which way it faces, or null to leave it as it was. */
export type Painter = (x: number, y: number, z: number, nx: number, ny: number, nz: number, base: THREE.Color) => THREE.Color | null;
export interface MeshOptions { glow?: boolean; glass?: boolean; clear?: boolean; wood?: boolean; metal?: boolean; detail?: boolean; jitter?: number; seed?: number; paint?: Painter | null; [more: string]: any }

export interface Task { id: number; title: string; ctx: "home" | "work"; stream: string; stage: "planned" | "started" | "built" | "waiting"; importance?: string; focus?: boolean; subtasks?: number[]; due?: string; estimate?: number; blocks?: number[]; waiting?: string; overdue?: boolean; supplies?: number; tier?: number; plot?: boolean; kind?: string; [more: string]: any }
export interface Dose { name: string; amount: string; at: string; taken: boolean; due?: boolean; status?: string; tracker?: number; reminder?: string }
export interface Supply { name: string; left: number | string; low?: boolean }
export interface Meeting { title: string; at: string; until: string; ctx?: string; past?: boolean; now?: boolean }
export interface Upcoming { id: number; title: string; day: string; ctx: string; stream: string }
export interface Water { today: number; goal: number; unit: string; step: number }
export interface Power { battery: number | null; solar: number | null; grid: number | null }
/** Everything the valley shows about your day. */
export interface Day {
  day: number; finished: number; points: number; power: Power; weather: string | null; dee: string | null;
  doses: Dose[]; supplies: Supply[]; checks: { name: string; done: boolean }[]; meetings: Meeting[]; upcoming: Upcoming[]; water: Water | null; tasks: Task[];
  streamDone: Record<string, number>; alerts?: any[]; doctor?: any; wellPanel?: any; wellDays: number; meetingsHeld: number;
}
/** What Stimworld sends for the day. */
export type Live = any;
/** Somewhere to keep documents: Stimworld, or the Claude artifact's own storage. */
export interface Store { doc(path: string): { get(): Promise<{ exists: boolean; data(): any; metadata?: { fromCache?: boolean } }>; set(data: unknown): Promise<unknown> } }

export interface PlaceInfo { kind?: string; title?: string; body?: () => [string, string | number][]; note?: string; link?: { label: string; href: string; top?: boolean } | null; open?: { label: string; fn: () => void }; doses?: boolean; ruin?: BuiltRuin; [more: string]: any; struct?: Struct; preview?: Preview }
/** Something in the valley you can pick. */
export interface Place extends PlaceInfo { group: Model }
export interface Preview { label: string; min: number; max: number; step: number; hint: string; get(): number; set(n: number): void; reset(): void }
/** A spot that can be cleared and built on: a ruin, a broken wall or a crossing. */
export interface Struct { key: string; x: number; z: number; ry: number; size?: number; original: (Model | null | undefined)[]; bridge?: { w: number }; ruin?: BuiltRuin; state: string; built: Model | null; lot: THREE.Mesh | null }
export interface RuinType { id: string; name: string; note: string; test?: (R: any) => boolean }
export interface RuinSpot { x: number; z: number; w: number; d: number; r: number; floors: number; face: Spot; label: string; type: RuinType; /** Its place key, such as "ruin:12". */ key?: string; collapsed?: boolean; farm?: any; model?: boolean; [more: string]: any }
/** A ruin as it stands in the valley: `wild` is it abandoned, `kept` is it reclaimed. */
export interface BuiltRuin { root: THREE.Group; wild: THREE.Group; kept: THREE.Group; R: RuinSpot; k: number; cleared?: boolean; force?: boolean; claim: Spot3; was?: boolean; [more: string]: any }
export interface View { target: THREE.Vector3; yaw: number; pitch: number; dist: number }
export interface Look { mat: THREE.ShaderMaterial; toon: boolean; pixel?: boolean }
export interface Device { id: string; name: string; kind: string; room: string; at: number[]; on?: boolean; tint?: string; face?: number[]; [more: string]: any }

export interface Asset { swap?: boolean; [more: string]: any; id: string; type: string; name: string; objs: Model[]; sub?: string; note?: string; group?: string; yard?: boolean; bkey?: string; place?: string; view?: () => View; plinth?: boolean; twin?: string; twinLabel?: string; variants?: { label: string; on(): boolean; set(): void }[]; preview?: Preview; added?: Added; enter?(): void; leave?(): void }
export interface Choice { type?: string; group?: string; item?: string }
export interface Move { dx: number; dz: number; a: number; dy?: number }
export interface Added { id: number; kind: string; x: number; z: number }
export interface CityRoad { id?: number; a: Spot; b: Spot; c?: Spot }
export interface Zone { id: number; road: number; at: number; plots: { x: number; z: number; a: number }[] }
export interface CityProp { id: number; kind: string; x: number; z: number; a: number }
export interface City { roads: CityRoad[]; zones: Zone[]; props: CityProp[]; extra: number; nid: number; /** Ruins reclaimed with supplies, by place key. */ reclaimed?: string[] }
/** What you've changed: buildings moved, swapped or added, and the town you've built. */
export interface Layout { moves: Record<string, Move>; swaps: Record<string, string>; added: Added[]; savedAt: number; city?: City }
/** The middle of a pavement, for people to walk along. */
export type Path = { x: number; y?: number; z: number }[];
/** Triangles being gathered into one shape: places, texture places and colours. */
export interface Surface { pos: number[]; uv: number[]; col: number[] }
