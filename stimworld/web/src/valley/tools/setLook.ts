/* setLook (tool)
   For: changing the look, and how sharp the picture is.
   Remember: the sharpness drops by itself when the device is slow. */
import * as THREE from "three";
import { $ } from "../world/page";
import { camera, host, renderer, scene, SMALL } from "../world/renderer";
import { goal, HOME, view } from "../world/view";
import { LOOK, looks, setLOOK } from "../atoms/looks";
import { SWAP } from "../atoms/materials";
import { PAINT } from "../atoms/painting";
import { REFL } from "../land/river";

let resized = false;
function resize() {
  const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w < 600 ? 52 : 38;
  const side = w >= 900 ? 352 : 0; // the task list covers the right edge on wide screens
  if (side) camera.setViewOffset(w, h, side / 2, 0, w, h); else camera.clearViewOffset();
  // portrait phones: closer in, centred on the oasis and the districts
  const tall = w / h < 0.8;
  HOME.dist = tall ? 4200 : 3900; HOME.target.set(-120, 460, tall ? -40 : -160);
  if (!resized) { view.dist = goal.dist = HOME.dist; view.target.copy(HOME.target); goal.target.copy(HOME.target); resized = true; }
  camera.updateProjectionMatrix();
}
export function setLook(name: string) {
  setLOOK(name); const L = looks[name];
  scene.traverse((o) => { if (!o.isMesh) return; for (const [soft, band] of SWAP) { if (L.toon && o.material === soft) { o.material = band; break; } if (!L.toon && o.material === band) { o.material = soft; break; } } });
  PAINT.quad.material = L.mat;
  $("#look").value = name;
  try { localStorage.setItem("landfall-look", name); } catch (e) {}
  if (typeof sizePaint === "function") sizePaint();
}
export function startLook() {
  $("#look").addEventListener("change", (e: any) => setLook(e.target.value));
  const ro = new ResizeObserver(() => { resize(); sizePaint(); });  ro.observe(host);  resize();  sizePaint();
  setLook(LOOK);
}
// Quality steps: how sharp the painting is, the brush size, the reflection's resolution and how often it's redrawn.
export const QUALITY = [{ paint: 1, r: 3, refl: 0.5, every: 1 }, { paint: 0.85, r: 2, refl: 0.4, every: 1 }, { paint: 0.72, r: 2, refl: 0.3, every: 2 }, { paint: 0.6, r: 2, refl: 0.25, every: 2 }];
export const perf = { level: SMALL ? 1 : 0, floor: SMALL ? 1 : 0, acc: 0, n: 0, calm: 0 };
function sizePaint() {
  const s = new THREE.Vector2(); renderer.getDrawingBufferSize(s);
  const Q = QUALITY[perf.level];
  const w = Math.max(2, Math.round(s.x * Q.paint)), h = Math.max(2, Math.round(s.y * Q.paint));
  PAINT.rt.setSize(w, h);
  Object.values(looks).forEach((L) => { if (!L.pixel) L.mat.uniforms.res.value.set(w, h); });
  const ps = SMALL ? 1 : 4 / 3, pw = Math.max(2, Math.round(s.x / ps)), ph = Math.max(2, Math.round(s.y / ps)); // three times the old pixel density
  PAINT.rtPix.setSize(pw, ph); looks.pixel.mat.uniforms.res.value.set(pw, ph);
  REFL.rt.setSize(Math.max(2, Math.round(s.x * Q.refl)), Math.max(2, Math.round(s.y * Q.refl)));
}
// Every second and a half, look at the average frame time and step quality down (or back up).
export function adapt(ms: number) {
  perf.acc += ms; perf.n++;
  if (perf.acc < 1500) return;
  const avg = perf.acc / perf.n; perf.acc = 0; perf.n = 0;
  if (avg > 28 && perf.level < QUALITY.length - 1) { perf.level++; perf.calm = 0; sizePaint(); }
  else if (avg < 19 && perf.level > perf.floor && ++perf.calm >= 3) { perf.level--; perf.calm = 0; sizePaint(); }
}
