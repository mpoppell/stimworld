/* renderer (world)
   For: the picture itself: the renderer, the scene and the camera.
   Remember: colours are used exactly as they're written, so three.js's own colour handling is off. */
import * as THREE from "three";
import { $ } from "./page";

THREE.ColorManagement.enabled = false;
export let host!: any;
export function showPicture() {
  host = $("#stage");
  host.appendChild(renderer.domElement);
}
/** What the light tells other parts of the valley, once they're built. */
export const HOOKS: { night: number | null; houseGlass: ((night: number) => void) | null } = { night: null, houseGlass: null };
export const renderer = new THREE.WebGLRenderer({ antialias: false }); // the painting pass smooths edges, so MSAA is wasted work
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // colours go to the screen as they are, as the looks expect
export const SMALL = Math.min(innerWidth, innerHeight) < 600;
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
export const scene = new THREE.Scene();
export const camera = new THREE.PerspectiveCamera(38, 1, 40, 34000); // a near plane of 40 keeps depth precise enough for clean outlines far off
export const canvas = renderer.domElement;
