/* sky (land)
   For: the sky, with the sun, its glow and the stars.
   Remember: lightFor in light.ts sets it for the time of day. */
import * as THREE from "three";
import { scene } from "../world/renderer";
import { col, PAL } from "../atoms/palette";

/* the sky: a warm gradient, the sun and its glow, horizon haze, stars after dark */
const skyGeo = new THREE.SphereGeometry(28000, 24, 14);
export const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: col(PAL.dullTeal) }, mid: { value: col(PAL.water2) }, hor: { value: col(PAL.beige) }, sunDir: { value: new THREE.Vector3(0, 0.5, -1) }, sunCol: { value: col(PAL.lightTan) }, night: { value: 0 }, time: { value: 0 } },
  vertexShader: "varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader: `uniform vec3 top,mid,hor,sunCol,sunDir;uniform float night,time;varying vec3 vD;
float hn(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hn(i),hn(i+vec2(1,0)),f.x),mix(hn(i+vec2(0,1)),hn(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 d=normalize(vD);float h=d.y;
vec3 c=mix(hor,mid,smoothstep(-0.03,0.14,h));c=mix(c,top,smoothstep(0.14,0.7,h));
float s=max(dot(d,normalize(sunDir)),0.);
c+=sunCol*(pow(s,90.)*0.5+pow(s,10.)*0.24);
c+=hor*0.16*(1.-smoothstep(0.,0.2,abs(h)));
vec3 p=floor(d*480.);float r=fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);
c+=night*step(0.9978,r)*smoothstep(0.03,0.3,h)*vec3(1.,.95,.85);
/* aurora australis: hanging curtains, strongest towards the south but reaching overhead, slowly folding */
if(night>0.01){vec2 q=normalize(vec2(d.x,d.z)+1e-5);float south=0.6+0.4*max(dot(q,vec2(0.7071,0.7071)),0.);
/* the pattern is read at points round a circle, not by angle, so it has no join where the angle wraps (that made a seam) */
float fold=vn(q*3.+vec2(time*.05,time*.03))*1.6+vn(q*9.+vec2(-time*.08,1.7))*.5;
float hb=h-fold*.06;float band=smoothstep(.0,.07,hb)*(1.-smoothstep(.16,.5,hb));
float rays=.55+.45*vn(q*60.+vec2(fold*8.,time*.4));
float a=band*rays*south*night;
vec3 ac=mix(vec3(.36,.92,.57),vec3(.2,.75,.66),smoothstep(.05,.3,h));ac=mix(ac,vec3(.85,.4,.6),smoothstep(.25,.5,hb)*.8);
c+=ac*a*1.05;}
gl_FragColor=vec4(c,1.);}` });
export const sky = new THREE.Mesh(skyGeo, skyMat);
 sky.frustumCulled = false;
 sky.renderOrder = -10;
export function buildSky() {
    scene.add(sky); // drawn first, so the backdrop rings paint over it without writing depth
  scene.fog = new THREE.Fog(PAL.beige, 5000, 19000);
  { const halo = new THREE.Mesh(new THREE.CircleGeometry(1250, 40), SUN_HALO), core = new THREE.Mesh(new THREE.CircleGeometry(820, 40), SUN_CORE);
    halo.renderOrder = -9; core.renderOrder = -8; core.position.z = 1; sunDisc.add(halo, core); sunDisc.frustumCulled = false; scene.add(sunDisc); }
}
// the sun: a disc far out beyond the painted layers, so it really does sink behind the mountains at dusk
export const sunDisc = new THREE.Group();
export const SUN_CORE = new THREE.MeshBasicMaterial({ color: PAL.offWhite, fog: false, depthWrite: false }), SUN_HALO = new THREE.MeshBasicMaterial({ color: PAL.beige, fog: false, depthWrite: false });
export let DUSK = 0;
export const setDUSK = (v: number) => (DUSK = v);
