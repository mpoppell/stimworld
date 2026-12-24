/* places (world)
   For: everything you can pick in the valley, by its key, such as "home" or "task:12".
   Remember: place() adds a model to the scene and makes it pickable in one go. */
import * as THREE from "three";
import { DATA } from "./day";
import { scene } from "./renderer";
import type { Model, Place, PlaceInfo } from "./types";

export const pickables: Model[] = [];
export const places: Record<string, Place> = {};
export function place(key: string, group: Model, info: PlaceInfo) { group.traverse((o: any) => { if (o.isMesh) { o.userData.pick = key; pickables.push(o); } }); places[key] = { group, ...info }; scene.add(group); return group; }
export const PICK_ONLY = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

export const taskOf = (id: number) => DATA.tasks.find((x) => x.id === id);
