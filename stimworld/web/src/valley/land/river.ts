/* river (land)
   For: the river, and the reflection in it.
   Remember: the reflection is drawn first, then used as a picture on the water. */
import * as THREE from "three";
import { height, riverW, riverX } from "../world/hills";
import { hash } from "../world/random";
import { camera, renderer, scene } from "../world/renderer";
import { view } from "../world/view";
import { col, PAL } from "../atoms/palette";

// the river: a ribbon on its own riverbed (so it runs down from the hills), rippling and reflecting the valley
export const REFL = { rt: new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), cam: new THREE.PerspectiveCamera(), plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), level: 0 };
export const waterMat = new THREE.ShaderMaterial({
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { tRefl: { value: null }, texMat: { value: new THREE.Matrix4() }, time: { value: 0 }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(1, 1, 1) }, light: { value: 1 } }]),
  vertexColors: true, fog: true,
  vertexShader: `#include <fog_pars_vertex>
uniform mat4 texMat;uniform float time;varying vec4 vR;varying vec3 vW;varying vec3 vC;
void main(){vec3 p=position;p.y+=sin(p.x*.02+time*.5)*.35+sin(p.z*.012-time*.7)*.45;
vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vR=texMat*w;vC=color;
vec4 mvPosition=viewMatrix*w;gl_Position=projectionMatrix*mvPosition;
#include <fog_vertex>
}`,
  fragmentShader: `#include <fog_pars_fragment>
uniform sampler2D tRefl;uniform float time,light;uniform vec3 sunDir,sunCol;varying vec4 vR;varying vec3 vW;varying vec3 vC;
void main(){
vec2 q=vW.xz;
vec2 rip=vec2(sin(q.x*.03+time*.45)+sin(q.y*.045-time*.6+q.x*.01),cos(q.y*.035+time*.4)+sin(q.x*.04+q.y*.02-time*.5))*.5;
vec3 N=normalize(vec3(rip.x*.05,1.,rip.y*.05));
vec3 V=normalize(cameraPosition-vW);
float fres=.28+.62*pow(1.-max(dot(N,V),0.),3.);
vec4 rc=vR;rc.xy+=rip*.004*rc.w;
vec3 refl=texture2DProj(tRefl,rc).rgb;
vec3 col=mix(vC*light,refl,fres*.55);
col+=sunCol*pow(max(dot(reflect(-normalize(sunDir),N),V),0.),160.)*.35;
gl_FragColor=vec4(col,1.);
#include <fog_fragment>
}` });
let water!: any;
export function buildRiver() {
  water = (() => {
    const pts = [], cols = [];
    const base = [col(PAL.water), col(PAL.water), col(PAL.water)]; // close tones: one calm body of water
    const bed = (z: number) => height(riverX(z), z) + 9;
    for (let z = -6500; z < 4700; z += 40) {
      const zs = [z, z + 40], segs = 6;
      for (let s = 0; s < segs; s++) {
        const quad = zs.map((zz) => { const w = riverW(zz) + 14, x0 = riverX(zz) - w; return [x0 + (2 * w * s) / segs, x0 + (2 * w * (s + 1)) / segs, zz]; });
        const [[a0, a1, za], [b0, b1, zb]] = quad, ya = bed(za), yb = bed(zb);
        pts.push(a0, ya, za, b0, yb, zb, a1, ya, za, a1, ya, za, b0, yb, zb, b1, yb, zb);
        for (let t = 0; t < 2; t++) { const k = base[Math.floor(hash(z + s, t) * 3)].clone().multiplyScalar(0.98 + hash(s, z) * 0.04); for (let v = 0; v < 3; v++) cols.push(k.r, k.g, k.b); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    const m = new THREE.Mesh(g, waterMat); m.frustumCulled = false; m.userData.asset = "river"; scene.add(m);
    // the mirror sits at the water's height through the town
    let sum = 0, n = 0; for (let z = -300; z <= 800; z += 50) { sum += bed(z); n++; }
    REFL.level = sum / n; REFL.plane.constant = -REFL.level + 1;
    return m;
  })();
}
waterMat.uniforms.tRefl.value = REFL.rt.texture;
const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
export function renderReflection() {
  const r = REFL.cam, L = REFL.level;
  r.copy(camera);
  r.position.set(camera.position.x, 2 * L - camera.position.y, camera.position.z);
  r.lookAt(view.target.x, 2 * L - view.target.y, view.target.z);
  r.updateMatrixWorld();
  waterMat.uniforms.texMat.value.copy(BIAS).multiply(r.projectionMatrix).multiply(r.matrixWorldInverse);
  const wasOn = water.visible; water.visible = false;
  renderer.clippingPlanes = [REFL.plane];
  renderer.setRenderTarget(REFL.rt); renderer.render(scene, r);
  renderer.clippingPlanes = [];
  water.visible = wasOn;
}
