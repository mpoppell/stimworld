/* air (land)
   For: clouds and birds.
   Remember: the frame loop moves them. */
import * as THREE from "three";
import { hash } from "../world/random";
import { scene } from "../world/renderer";
import { facet } from "../atoms/mesh";
import { PAL } from "../atoms/palette";

// birds: a loose skein crossing the head of the valley at dusk, flapping lazily
export const BIRD = new THREE.MeshBasicMaterial({ color: PAL.charcoal }), birds = new THREE.Group();
export function buildAir() {
  for (let i = 0; i < 11; i++) {
    const b = new THREE.Group(), row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
    b.add(new THREE.Mesh(new THREE.BoxGeometry(14, 5, 6), BIRD));
    [-1, 1].forEach((w) => { const wing = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(40, 2, 12), BIRD); m.position.x = w * 20; wing.add(m); wing.userData.w = w; b.add(wing); });
    b.position.set(-row * 70, side * row * 18 + (hash(i, 1) - 0.5) * 20, side * row * 60);
    b.userData.phase = hash(i, 2) * 6;
    birds.add(b);
  }  scene.add(birds);
  for (let k = 0; k < 16; k++) {
    const g = new THREE.Group(), n = 5 + Math.floor(hash(k, 1) * 4);
    for (let i = 0; i < n; i++) {
      const r = 160 + hash(k, i + 2) * 180;
      const m = new THREE.Mesh(facet(new THREE.IcosahedronGeometry(r, 2), PAL.offWhite, 0.04, k * 10 + i), CLOUD);
      m.position.set((i - n / 2) * r * 0.75, Math.sin((i / (n - 1)) * Math.PI) * r * 0.7 + (hash(k, i + 9) - 0.3) * r * 0.3, (hash(k, i + 5) - 0.5) * r); m.scale.set(1.1, 0.85, 0.95); g.add(m); // heaped up in the middle, like summer cumulus
    }
    g.add(new THREE.Mesh(facet(new THREE.CylinderGeometry(n * 90, n * 90, 30, 10), PAL.white, 0.04, k), CLOUD)); g.children[g.children.length - 1].scale.set(1.3, 1, 0.5); // the flat base
    g.position.set(-10000 + hash(k, 3) * 20000, 2000 + hash(k, 4) * 1400, -3600 - hash(k, 5) * 7000);
    scene.add(g); clouds.push(g);
  }
}
birds.visible = false;

// low-poly clouds, lit warm from below, drifting slowly
export const CLOUD = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: PAL.slate });
export const clouds: THREE.Group[] = [];
