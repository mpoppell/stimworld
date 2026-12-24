/* painting (atom)
   For: the finished picture's repaint: every frame is drawn, then painted again in the chosen look.
   Remember: this one holds the watercolour. */
import * as THREE from "three";
import { hash } from "../world/random";
import { camera, SMALL } from "../world/renderer";
import { col, PAL } from "./palette";

/* the painting: render the scene, then repaint every frame as watercolour
   A Kuwahara filter turns detail into flat patches of paint (the look Susurrus is built on); then
   pigment pools at the edges, the paper's grain shows through and the colours are softened like a wash. */
export const PAINT: any = {
  rt: (() => { const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const t = new THREE.WebGLRenderTarget(4, 4, o); t.samples = SMALL ? 2 : 4; // smooths every edge before the look is painted over it
    t.depthTexture = new THREE.DepthTexture(); t.depthTexture.type = THREE.UnsignedIntType; return t; })(),
  scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
};
// Paper grain and fibres, the uneven wash and the brush wobble are baked once into a small tiling texture,
// so the shader reads them instead of computing noise for every pixel.
PAINT.paper = (() => {
  const N = 256, d = new Uint8Array(N * N * 4);
  const tn = (x: number, y: number, cells: number, seed: number) => { const u = (x / N) * cells, v = (y / N) * cells, xi = Math.floor(u), yi = Math.floor(v), fx = u - xi, fy = v - yi;
    const H = (i: number, j: number) => hash(((i % cells) + cells) % cells + seed * 101, ((j % cells) + cells) % cells + seed * 57);
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), a = H(xi, yi), b = H(xi + 1, yi), c = H(xi, yi + 1), e = H(xi + 1, yi + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + e) * sx * sy; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    const grain = hash(x, y + 3) * 0.5 + tn(x, y, 85, 1) * 0.5, fibre = tn(x, y, 128, 4) * tn(x, y, 10, 5);
    d[i] = Math.round(255 * Math.min(1, Math.max(0, (0.955 + grain * 0.06 - fibre * 0.04 - 0.9) / 0.15)));
    d[i + 1] = Math.round(255 * (tn(x, y, 8, 6) * 0.6 + tn(x, y, 32, 7) * 0.4));
    d[i + 2] = Math.round(255 * tn(x, y, 12, 8)); d[i + 3] = Math.round(255 * tn(x, y, 12, 9));
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
})();
PAINT.mat = new THREE.ShaderMaterial({
  defines: { R: 3 },
  uniforms: { tDiffuse: { value: PAINT.rt.texture }, tDepth: { value: PAINT.rt.depthTexture }, tPaper: { value: PAINT.paper }, res: { value: new THREE.Vector2(4, 4) }, paper: { value: col(PAL.offWhite) }, cNear: { value: camera.near }, cFar: { value: camera.far } },
  vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}",
  // Watercolour, after Susurrus's cosy painted world: crisp shapes laid in as flat, slightly granular washes; pigment
  // pooling into a thin darker line where one wash meets another; shadows going warm brown rather than grey; lights
  // thinning to the cream of the paper. No blur, no wobble, no texture laid over the top.
  fragmentShader: `uniform sampler2D tDiffuse,tPaper,tDepth;uniform vec2 res;uniform vec3 paper;uniform float cNear,cFar;varying vec2 vUv;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
  vec2 px=1./res;
  vec3 c=texture2D(tDiffuse,vUv).rgb;
  vec3 n=(texture2D(tDiffuse,vUv+vec2(px.x,0)).rgb+texture2D(tDiffuse,vUv-vec2(px.x,0)).rgb+texture2D(tDiffuse,vUv+vec2(0,px.y)).rgb+texture2D(tDiffuse,vUv-vec2(0,px.y)).rgb)*.25;
  float L=lum(c);
  // washes: values settle into a few soft layers, as glazes do
  float b=floor(L*5.+.5)/5.;c*=mix(1.,b/max(L,.02),.35);L=lum(c);
  // pigment pools at the edge of a wash
  float e=length(c-n);
  c=mix(c,c*vec3(.62,.55,.5),smoothstep(.04,.16,e)*.55);
  // warm darks, creamy lights, a touch less saturation, like pigment on paper
  c=mix(c,vec3(.36,.27,.2),(1.-smoothstep(.04,.42,L))*.3);
  c=mix(c,paper,smoothstep(.7,1.,L)*.4);
  c=mix(vec3(lum(c)),c,.9);
  gl_FragColor=vec4(c,1.);
}`, depthTest: false, depthWrite: false });
PAINT.rtPix = (() => { const t = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); t.depthTexture = new THREE.DepthTexture(); t.depthTexture.type = THREE.UnsignedIntType; return t; })();
PAINT.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), PAINT.mat);
PAINT.scene.add(PAINT.quad);
