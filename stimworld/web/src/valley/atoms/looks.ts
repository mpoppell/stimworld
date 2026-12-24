/* looks (atom)
   For: the four looks, and which one is on: diorama, storybook, pixel and watercolour.
   Remember: each one is a shader that repaints the finished picture. */
import * as THREE from "three";
import { camera } from "../world/renderer";
import type { Look } from "../world/types";
import { PAINT } from "./painting";
import { col, PAL } from "./palette";

const SHARED = `uniform sampler2D tDiffuse,tDepth,tPaper;uniform vec2 res;uniform vec3 paper;uniform float cNear,cFar;varying vec2 vUv;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
float D(vec2 uv){float z=texture2D(tDepth,uv).x;return (cNear*cFar)/(cFar-z*(cFar-cNear));}
`;
export const looks: Record<string, Look> = {};
const lookMat = (frag: string, rt: THREE.WebGLRenderTarget, extra = {}) => new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: rt.texture }, tDepth: { value: rt.depthTexture }, tPaper: { value: PAINT.paper }, res: { value: new THREE.Vector2(4, 4) }, paper: { value: col(PAL.offWhite) }, cNear: { value: camera.near }, cFar: { value: camera.far }, ...extra },
  vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: SHARED + frag, depthTest: false, depthWrite: false });
looks.watercolour = { mat: PAINT.mat, toon: false };
// Storybook: ink lines where shapes overlap or colours change, cross-hatching in the shade, colour in a few flat washes, on paper.
looks.storybook = { toon: false, mat: lookMat(`void main(){
  vec2 px=1./res,q=gl_FragCoord.xy;
  vec2 wob=vec2(0.);
  vec3 c=texture2D(tDiffuse,vUv).rgb;
  c=mix(c,floor(c*7.+.5)/7.,.45);
  float d=D(vUv);
  vec2 o=px*mix(1.5,.7,smoothstep(1500.,7000.,d));
  float ed=(abs(D(vUv+wob-vec2(o.x,0))-D(vUv+wob+vec2(o.x,0)))+abs(D(vUv+wob+vec2(0,o.y))-D(vUv+wob-vec2(0,o.y))))/d;
  float lc=abs(lum(texture2D(tDiffuse,vUv+vec2(o.x,0)).rgb)-lum(texture2D(tDiffuse,vUv-vec2(o.x,0)).rgb))+abs(lum(texture2D(tDiffuse,vUv+vec2(0,o.y)).rgb)-lum(texture2D(tDiffuse,vUv-vec2(0,o.y)).rgb));
  float ink=max(smoothstep(.012,.045,ed),smoothstep(.16,.34,lc)*.7)*(1.-smoothstep(4500.,7000.,max(d,D(vUv+vec2(0,o.y)))));
  float L=lum(c);
  float h1=step(.5,fract((q.x+q.y)/5.))*(1.-smoothstep(.26,.42,L));
  float h2=step(.5,fract((q.x-q.y)/5.))*(1.-smoothstep(.14,.27,L));
  vec3 inkC=vec3(.24,.17,.15);
  c=mix(c,inkC,max(h1,h2)*.32);
  c=mix(c,vec3(.97,.93,.84),.06);
  gl_FragColor=vec4(c,1.);}`, PAINT.rt) };
// Toy diorama: banded light, crisp coloured outlines, and a tilt-shift blur so the town looks like a model on a table.
looks.diorama = { toon: true, mat: lookMat(`void main(){
  vec2 px=1./res;
  float b=smoothstep(.2,.5,vUv.y-.46); // tilt-shift at the top of the screen only: the foreground stays sharp
  vec3 c=texture2D(tDiffuse,vUv).rgb*.2;float tot=.2;
  for(int i=0;i<12;i++){float a=float(i)*2.39996,r=sqrt(float(i)+.5)/3.5;vec2 o=vec2(cos(a),sin(a))*r*px*b*7.;c+=texture2D(tDiffuse,vUv+o).rgb;tot+=1.;}
  c/=tot;
  float d=D(vUv);vec2 o=px*1.3;
  float ed=(abs(D(vUv-vec2(o.x,0))-D(vUv+vec2(o.x,0)))+abs(D(vUv+vec2(0,o.y))-D(vUv-vec2(0,o.y))))/d;
  float line=smoothstep(.02,.06,ed)*(1.-b*.8)*(1.-smoothstep(4500.,7000.,max(d,D(vUv+vec2(0,o.y)))));
  float L=lum(c);c=mix(vec3(L),c,1.18)*vec3(1.03,1.,.95);
  vec2 v=vUv-.5;c*=1.-dot(v,v)*.4;
  gl_FragColor=vec4(c,1.);}`, PAINT.rt) };
// Hi-bit pixel art: the scene drawn small, every colour snapped to a cosy 32-colour palette with light dithering, dark outlines.
const PIXEL_PALETTE = [ // drawn from the shared palette: concrete, greens, sky and hill blues, timber, earth, the four paints
  PAL.charcoal, PAL.charcoal, PAL.slate, PAL.charcoal, PAL.reclaim, PAL.white, PAL.offWhite,
  PAL.teal, PAL.emerald, PAL.emerald, PAL.leaf, PAL.shoot, PAL.spring, PAL.emerald, PAL.dullGreen, PAL.lichen,
  PAL.teal, PAL.dullTeal, PAL.water2, PAL.water2, PAL.water, PAL.water2,
  PAL.milkChocolate, PAL.sepia, PAL.dullOrange, PAL.ochre, PAL.sand,
  PAL.terra, PAL.darkAquamarine, PAL.gold, PAL.plum, PAL.gold].map((h) => new THREE.Vector3(...col(h).toArray()));
looks.pixel = { toon: true, pixel: true, mat: lookMat(`uniform vec3 pal[32];
void main(){
  vec2 cellv=floor(vUv*res);vec2 uv=(cellv+.5)/res;vec2 px=1./res;
  vec3 c=texture2D(tDiffuse,uv).rgb;
  float d=D(uv);
  float nb=min(min(D(uv+vec2(px.x,0)),D(uv-vec2(px.x,0))),min(D(uv+vec2(0,px.y)),D(uv-vec2(0,px.y))));
  float edge=step(.05,(d-nb)/d)*(1.-step(6500.,nb));
  c+=(fract(52.9829189*fract(.06711056*cellv.x+.00583715*cellv.y))-.5)*.035;
  vec3 best=pal[0];float bd=1e9;
  for(int i=0;i<32;i++){vec3 e=c-pal[i];float dd=dot(e*e,vec3(.35,.5,.15));if(dd<bd){bd=dd;best=pal[i];}}
  gl_FragColor=vec4(best,1.);}`, PAINT.rtPix, { pal: { value: PIXEL_PALETTE } }) };
export let LOOK = "diorama";
export const setLOOK = (v: string) => (LOOK = v);
try { const saved = localStorage.getItem("landfall-look"); if (saved && looks[saved]) LOOK = saved; } catch (e) {}
