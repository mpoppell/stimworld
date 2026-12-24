/* hills (world)
   For: the shape of the land: the river's path, the spring, and how high the ground is anywhere.
   Remember: height() has the river cut into it already. */
import * as THREE from "three";
import { fbm, smooth } from "./random";

// the river winds down the valley from the back (−z) towards you (+z); the spring widens it into a pool
export const riverX = (z: number) => 70 * Math.sin(z * 0.0021 + 0.6) + 35 * Math.sin(z * 0.0057);
// where the colony started: on the home bank, beside the bridge
export const SPRING = new THREE.Vector2(-150, 600);
export const riverW = (z: number) => 128 + 16 * Math.sin(z * 0.0021);
export const height = (x: number, z: number) => {
  const a = Math.abs(x - riverX(z));
  let y = (fbm(x * 0.01, z * 0.01) - 0.5) * 14;
  // the slopes: a wide, gentle valley floor, then low rounded hills on both sides
  const side = smooth(2300, 3700, a);
  const left = x < riverX(z);
  y += side * (200 + 360 * smooth(0.1, 0.9, fbm(x * 0.0008 + (left ? 3 : 11), z * 0.0009)) + (left ? 40 : 0)) + smooth(300, 1100, a) * 28 * fbm(x * 0.004, z * 0.004);
  // rounded hills closing the head of the valley; the river slips out through a gorge
  y += smooth(-1500, -2700, z) * (120 + 200 * smooth(0.1, 0.9, fbm(x * 0.0009 + 7, z * 0.0009 + 4))) * (0.15 + 0.85 * smooth(160, 760, a));
  // the river channel
  y -= 24 * (1 - smooth(riverW(z) - 8, riverW(z) + 34, a));
  return y;
};
export const riverDist = (x: number, z: number) => Math.abs(x - riverX(z)) - riverW(z);
