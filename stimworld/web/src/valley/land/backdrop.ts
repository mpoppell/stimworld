/* backdrop (land)
   For: the far hills and mist, painted on rings around the valley.
   Remember: each ring is further away and paler. */
import * as THREE from "three";
import { fbm, hash, smooth } from "../world/random";
import { scene, SMALL } from "../world/renderer";
import { col, fade, PAL } from "../atoms/palette";

/* the backdrop: painted layers on rings around the valley
   Like the painted flats behind a model town. Each layer is a silhouette drawn once onto a canvas in shades of grey,
   then tinted for the time of day. They sit at real distances, so they slide past each other as the camera moves. */
export const BACKDROP: { mat: THREE.ShaderMaterial; tint: THREE.Color; haze: number; m: THREE.Mesh }[] = [];
export const RING_C = new THREE.Vector3(0, 0, -900); // the middle of the valley
function backdropLayer({ radius, height, y0, tint, haze, order, width, draw, mist = 0.5 }: { radius: number; height: number; y0: number; tint: string; haze: number; order: number; width: number; draw(g: CanvasRenderingContext2D, W: number, H: number): void; mist?: number }) {
  const W = SMALL ? width / 2 : Math.min(8192, width * 2), H = SMALL ? 256 : 1024; // painted finer, so the hills don't break into pixels up close
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d")!;
  draw(g, W, H);
  { const soft = document.createElement("canvas"); soft.width = W; soft.height = H; const sg = soft.getContext("2d")!; // soften: blur the painted layer, nearer layers less
    sg.filter = `blur(${Math.round((SMALL ? 1 : 4) * (1 + (radius - 7600) / 4000) * (radius < 8000 ? 1.6 : 1))}px)`; /* the nearest hills blurred most, like a camera focused on the town */ sg.drawImage(cv, 0, 0); g.clearRect(0, 0, W, H); g.drawImage(soft, 0, 0); }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 4;
  // soft blended edges (blurred paint, no dithered cut-out), tinted, then faded into the horizon colour towards its foot
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { map: { value: tex }, tint: { value: col(tint) }, hor: { value: col(PAL.white) }, haze: { value: haze }, mist: { value: mist } },
    vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "uniform sampler2D map;uniform vec3 tint,hor;uniform float haze,mist;varying vec2 vUv;void main(){vec4 t=texture2D(map,vUv);float a=smoothstep(.06,.62,t.a);if(a<.01)discard;vec3 c=tint*t.rgb;float m=haze+(1.-haze)*mist*(1.-smoothstep(0.,.6,vUv.y));gl_FragColor=vec4(mix(c,hor,m),a);}" });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 384, 1, true), mat);
  m.position.set(RING_C.x, y0 + height / 2, RING_C.z);
  m.renderOrder = order; m.frustumCulled = false;
  scene.add(m);
  BACKDROP.push({ mat, tint: col(tint), haze, m });
  return m;
}
// u runs once round the ring; the river leaves the valley at u = 0.5 (straight up the valley)
const awayFromRiver = (u: number, w: number) => smooth(0.012, w + 0.04, Math.abs(u - 0.503)); // a flat-floored gap where the river runs out
function silhouette(g: CanvasRenderingContext2D, W: number, H: number, heightAt: (u: number) => number, step = 2) {
  g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W; x += step) g.lineTo(x, H - heightAt(x / W) * H);
  g.lineTo(W, H); g.closePath();
}
export function buildBackdrop() {
  // 1. wooded foothills, soft and rounded, with tree crowns along the skyline; low where the river runs out
  backdropLayer({ radius: 7600, height: 1700, y0: -250, tint: PAL.dullGreen, haze: 0.22, mist: 0.45, order: -4, width: 4096, draw: (g: CanvasRenderingContext2D, W: number, H: number) => {
    const base = (u: number) => (0.2 + 0.34 * fbm(u * 34, 3.1)) * (0.3 + 0.7 * awayFromRiver(u, 0.06));
    const wood = (u: number) => smooth(0.45, 0.6, fbm(u * 90, 8.2)); // where the copses are
    const h = (u: number) => base(u) + 0.035 * wood(u) * (0.6 + 0.4 * Math.abs(Math.sin(u * 2600)));
    silhouette(g, W, H, h); g.fillStyle = PAL.white; g.fill();
    g.save(); g.clip();
    for (let x = 0; x < W; x += 5) { const u = x / W; if (wood(u) > 0.3) { const top = H - h(u) * H; g.fillStyle = fade(PAL.darkGreen, 0.16); g.beginPath(); g.arc(x, top + 9 + hash(x, 1) * 8, 5 + hash(x, 2) * 4, 0, Math.PI * 2); g.fill(); } } // canopy texture
    const grad = g.createLinearGradient(0, 0, 0, H); grad.addColorStop(0, fade(PAL.pureBlack, 0)); grad.addColorStop(1, fade(PAL.pureBlack, 0.25)); g.fillStyle = grad; g.fillRect(0, 0, W, H);
    g.restore();
    g.strokeStyle = PAL.white; g.lineWidth = 2; silhouette(g, W, H, h); g.stroke();
    g.clearRect(0, H - 2, W, 2);
  } });
  backdropLayer({ radius: 8700, height: 420, y0: -120, tint: PAL.offWhite, haze: 0.15, mist: 0, order: -4, width: 2048, draw: mistBank(4.1) });
  backdropLayer({ radius: 10200, height: 1500, y0: -250, tint: PAL.teal, haze: 0.3, mist: 0.75, order: -3, width: 4096, draw: rollingHills(5.3, 16, 0.22, 0.42, true) });
  backdropLayer({ radius: 11600, height: 520, y0: -100, tint: PAL.offWhite, haze: 0.15, mist: 0, order: -3, width: 2048, draw: mistBank(7.7) });
  backdropLayer({ radius: 13400, height: 1900, y0: -250, tint: PAL.dullTeal, haze: 0.42, mist: 0.75, order: -2, width: 2048, draw: rollingHills(9.1, 11, 0.24, 0.45, false) });
  backdropLayer({ radius: 16500, height: 2200, y0: -250, tint: PAL.water2, haze: 0.55, mist: 0.6, order: -1, width: 2048, draw: rollingHills(12.4, 7, 0.3, 0.42, false) });
}
// 2-4. rolling hills, range behind range, bluer and paler with distance, each sitting in a bank of valley mist
function rollingHills(seed: number, freq: number, lo: number, amp: number, trees: boolean) {
  return (g: CanvasRenderingContext2D, W: number, H: number) => {
    const h = (u: number) => lo + amp * smooth(0.15, 0.85, fbm(u * freq, seed)) + 0.04 * Math.sin(u * freq * 9 + seed) * amp;
    silhouette(g, W, H, h, 1); g.fillStyle = PAL.white; g.fill();
    g.save(); g.clip();
    for (let x = 0; x < W; x++) { // the sunny side of each rise a little lighter, the far side a little shaded
      const top = H - h(x / W) * H, k = Math.max(-1, Math.min(1, (h((x - 10) / W) - h((x + 10) / W)) * W / 20 * 1.2));
      const gr = g.createLinearGradient(0, top, 0, top + H * 0.3); gr.addColorStop(0, k > 0 ? fade(PAL.grey98, 0.2 * k) : fade(PAL.navy, -0.14 * k)); gr.addColorStop(1, fade(PAL.pureBlack, 0));
      g.fillStyle = gr; g.fillRect(x, top, 1, H - top);
    }
    if (trees) for (let x = 0; x < W; x += 4) if (fbm(x / W * 60, seed + 3) > 0.52) { const top = H - h(x / W) * H; g.fillStyle = fade(PAL.hunterGreen, 0.14); g.beginPath(); g.ellipse(x, top + 6 + hash(x, seed) * 10, 3 + hash(x, 2) * 3, 5 + hash(x, 3) * 4, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
  };
}
function mistBank(seed: number) { // a soft white band, thick in the middle, wisping out at the top
  return (g: CanvasRenderingContext2D, W: number, H: number) => {
    for (let x = 0; x < W; x += 2) {
      const top = H * (0.2 + 0.35 * fbm(x / W * 22, seed)), gr = g.createLinearGradient(0, top, 0, H);
      gr.addColorStop(0, fade(PAL.pureWhite, 0)); gr.addColorStop(0.35, fade(PAL.pureWhite, 0.75)); gr.addColorStop(0.8, fade(PAL.pureWhite, 0.55)); gr.addColorStop(1, fade(PAL.pureWhite, 0));
      g.fillStyle = gr; g.fillRect(x, top, 2, H - top);
    }
  };
}
