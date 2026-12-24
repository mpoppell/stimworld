import * as THREE from "three";
import { renderer, scene } from "./world/renderer";
import { buildValley } from "./tools/buildValley";
import { frame } from "./tools/frame";
import { setLook } from "./tools/setLook";

buildValley();
// for the checks in browser_tests, which draw frames of their own
window.valleyForTests = { THREE, scene, renderer, setLook, frame };
