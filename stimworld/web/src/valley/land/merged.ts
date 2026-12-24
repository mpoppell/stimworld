/* merged (land)
   For: adding everything that was gathered up while building, as a few big meshes.
   Remember: run it last. */
import * as THREE from "three";
import { hash } from "../world/random";
import { scene } from "../world/renderer";
import { clear, greenR, PLOTS } from "../world/streets";
import { LIT } from "../atoms/materials";
import { bake, CARS, concat, decor, DECOR_SETS, WHITE_C } from "../atoms/merge";
import { facet } from "../atoms/mesh";
import { col, PAL } from "../atoms/palette";
import { paintGround } from "./ground";
import { scatterTrees } from "./woods";

export function addDecor() {
  { if (decor.length) { const m = new THREE.Mesh(concat(decor), LIT); m.castShadow = m.receiveShadow = true; m.userData.asset = "props"; scene.add(m); }
    if (CARS.length) { // the wrecked cars: one body (painted per car) and one cabin, each drawn as instances: two draw calls for all of them
      const body = facet(new THREE.BoxGeometry(64, 16, 26), PAL.pureWhite, 0.25, 11).translate(0, 11, 0), cab = facet(new THREE.BoxGeometry(34, 13, 24), PAL.charcoal, 0.18, 12).translate(-4, 25, 0);
      const bodies = new THREE.InstancedMesh(body, LIT, CARS.length), cabs = new THREE.InstancedMesh(cab, LIT, CARS.length), s = new THREE.Matrix4();
      CARS.forEach((c, i) => { const v = 0.94 + hash(i, 33) * 0.14; s.makeScale(v, 1, 1); const m = c.m.clone().multiply(s); bodies.setMatrixAt(i, m); cabs.setMatrixAt(i, m); bodies.setColorAt(i, col(c.paint)); cabs.setColorAt(i, WHITE_C); }); // (cabins get plain white, so both share the material's instanced-colour shader)
      // the shared shape's bounds cover every car, so culling, shadows and the editor's framing see them all
      const all = new THREE.Box3(); CARS.forEach((c) => all.expandByPoint(new THREE.Vector3().setFromMatrixPosition(c.m))); all.expandByScalar(45);
      [body, cab].forEach((g) => { g.boundingBox! = all.clone(); g.boundingSphere = all.getBoundingSphere(new THREE.Sphere()); });
      [bodies, cabs].forEach((m) => { m.castShadow = m.receiveShadow = true; m.userData.asset = "props:cars"; m.instanceMatrix.needsUpdate = true; scene.add(m); });
      bodies.instanceColor!.needsUpdate = true; cabs.instanceColor!.needsUpdate = true; }
    Object.entries(DECOR_SETS).forEach(([name, list]) => { if (!list.length) return; const m = new THREE.Mesh(concat(list), LIT); m.castShadow = m.receiveShadow = true; m.userData.asset = name === "kerbs" ? "roads" : "props:" + name; scene.add(m); }); }
  paintGround(greenR);
}
export function addWoods() {
  /* Tasks don't raise buildings: finishing one earns supplies, which you spend in Build. (buildFor stays for the editor.) */
  // trees everywhere the land is green, kept clear of the buildings
  Object.values(PLOTS).flat().forEach(([x, z]) => clear(x, z, 150));
  scatterTrees();
  {
    let n = 0; bake.forEach((g) => (n += g.attributes.position.count));
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), colr = new Float32Array(n * 3);
    let o = 0; bake.forEach((g) => { pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); colr.set(g.attributes.color.array, o); o += g.attributes.position.count * 3; });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(colr, 3));
    const forest = new THREE.Mesh(g, LIT); forest.castShadow = forest.receiveShadow = true; forest.userData.asset = "trees"; scene.add(forest);
  }
}
