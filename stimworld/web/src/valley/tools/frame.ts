/* frame (tool)
   For: what happens on every frame: moving things, then drawing the picture.
   Remember: keep it quick, since it runs 60 times a second. */
import * as THREE from "three";
import { shift } from "../world/chosen";
import { clock, frameNo, last, setClock, setFrameNo, setLast } from "../world/clock";
import { DATA, isReclaimed } from "../world/day";
import { height, riverW, riverX } from "../world/hills";
import { $, reduce } from "../world/page";
import { camera, renderer, scene } from "../world/renderer";
import { CLAIMS, greenGoal, greenR, setGreenR } from "../world/streets";
import { EDIT, goal, placeCamera, view } from "../world/view";
import { LOOK, looks } from "../atoms/looks";
import { PAINT } from "../atoms/painting";
import { SMOKE } from "../molecules/fittings";
import { birds, clouds } from "../land/air";
import { paintGround } from "../land/ground";
import { AURORA } from "../land/light";
import { renderReflection, waterMat } from "../land/river";
import { DUSK, sky, skyMat, sunDisc } from "../land/sky";
import { dee } from "../organisms/dee";
import { folk, folkCheck, folkTick, setFolkCheck, walkFolk } from "../organisms/folk/folk";
import { lanterns, launch } from "../organisms/lanterns";
import { ruins } from "../organisms/ruins/list";
import { stopShift } from "../panels/actions";
import { placeClinicNote } from "../panels/clinicNote";
import { toast } from "../panels/toast";
import { adapt, perf, QUALITY } from "./setLook";

const SPINNERS: any[] = [];
export function findSpinners() {
    scene.traverse((o) => { if (o.userData.spin) SPINNERS.push(o); });
}
const _dv = new THREE.Vector3(), DETAIL = { t: 0, list: null as any };
function hideFarDetail() {
  if (!DETAIL.list || DETAIL.t++ % 240 === 0) { DETAIL.list = []; scene.traverse((o) => { if (o.isMesh && o.userData.detail) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); DETAIL.list.push(o); } }); } // re-gathered now and then, as things get built
  const far = (renderer.domElement.height / Math.tan((camera.fov * Math.PI) / 360)) * 0.9; // 2-unit details shrink under ~1.5 px beyond this distance
  for (const o of DETAIL.list) { _dv.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld); const d = _dv.distanceTo(camera.position) - o.geometry.boundingSphere.radius * 0.5;
    o.visible = d < (o.visible ? far * 1.05 : far); } // a little hysteresis, so nothing flickers at the edge
}
export function frame(now: number) {
  const ms = now - last;
  const dt = Math.min(0.05, ms / 1000); setLast(now); setClock(clock + dt);
  adapt(ms); skyMat.uniforms.time.value = clock;
  { const nt = skyMat.uniforms.night.value, pulse = reduce ? 0.6 : 0.55 + 0.3 * Math.sin(clock * 0.21) * Math.sin(clock * 0.067 + 1.3);
    AURORA.intensity = Math.PI * nt * 0.42 * pulse; AURORA.color.setHSL(0.42 - 0.12 * Math.max(0, Math.sin(clock * 0.05)), 0.7, 0.62); } if (DETAIL.t % 8 === 0 || !DETAIL.list) hideFarDetail(); else DETAIL.t++;
  const ease = reduce ? 1 : 1 - Math.pow(0.002, dt);
  view.target.lerp(goal.target, ease); view.yaw += (goal.yaw - view.yaw) * ease; view.pitch += (goal.pitch - view.pitch) * ease; view.dist += (goal.dist - view.dist) * ease;
  placeCamera(); sky.position.copy(camera.position); sunDisc.lookAt(camera.position);
  ruins.forEach((r) => {
    const want = (r.force ?? isReclaimed(r.R)) ? 1 : 0;
    r.k += (want - r.k) * (reduce ? 1 : Math.min(1, dt * 1.2));
    r.wild.visible = r.k < 0.98; r.wild.scale.setScalar(Math.max(0.01, 1 - r.k));
    r.kept.visible = r.k > 0.02; r.kept.scale.set(1, Math.max(0.01, r.k), 1);
    if (r.fWild) { r.fWild.visible = !r.cleared && r.k < 0.5; r.fKept.visible = !r.cleared && r.k >= 0.5; }
    if (want && !r.was) { launch(r); toast(`Reclaimed: ${r.R.label}`); CLAIMS.push(r.claim); paintGround(greenR); }
    if (!want && r.was) { const i = CLAIMS.indexOf(r.claim); if (i >= 0) CLAIMS.splice(i, 1); paintGround(greenR); }
    r.was = !!want;
  });
  if (!reduce) {
    SPINNERS.forEach((o) => (o.rotation.z += dt * 2));
    clouds.forEach((c, i) => { c.position.x += dt * (8 + (i % 3) * 4); if (c.position.x > 9500) c.position.x = -9500; });
    birds.visible = DUSK > 0.3;
    if (birds.visible) {
      const T = (clock % 80) / 80; // across the gap every 80 seconds
      birds.position.set(-7000 + T * 14000, 950 + Math.sin(clock * 0.4) * 40, -5600 + Math.sin(T * Math.PI) * 600);
      birds.children.forEach((b) => { const f = Math.sin(clock * 5 + b.userData.phase) * 0.55; b.children.forEach((w) => { if (w.userData.w) w.rotation.z = w.userData.w * f; }); b.position.y += Math.sin(clock * 1.3 + b.userData.phase) * 0.15; });
    }
  }
  if (!reduce) SMOKE.forEach((sm) => { const t = (clock * 0.35 + sm.phase) % 1; sm.puff.position.set(sm.x + t * 8, sm.y + t * 34, sm.z); sm.puff.scale.setScalar(0.6 + t * 1.2); });
  lanterns.forEach((x) => { x.life += dt; x.l.position.y += x.v * 60 * dt; x.l.rotation.y += dt * 2; x.l.scale.setScalar(Math.max(0.01, 1 - x.life / 5)); });
  for (let i = lanterns.length - 1; i >= 0; i--) if (lanterns[i].life > 5) { scene.remove(lanterns[i].l); lanterns.splice(i, 1); }
  if (Math.abs(greenGoal - greenR) > 0.05) { setGreenR(greenR + (greenGoal - greenR) * Math.min(1, dt * 1.5)); paintGround(greenR); }
  if ((setFolkCheck(folkCheck - dt)) <= 0) { setFolkCheck(2); folkTick(); }
  folk.forEach((f) => walkFolk(f, reduce ? 0 : Math.min(dt, 0.1)));
  const a = DATA.dee === "cleaning" && !reduce ? clock * 0.2 : 0;
  const dz = 160 + Math.sin(a) * 300, dx = riverX(dz) - riverW(dz) - 22; dee.position.set(dx, height(dx, dz) + 4, dz);
  waterMat.uniforms.time.value = reduce ? 0 : clock;
  if (shift) { const left = Math.max(0, shift.end - now); const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000); const el = $("#shiftT"); if (el) el.textContent = `Shift ${m}:${String(s).padStart(2, "0")}`; if (!left) stopShift(); }
  placeClinicNote();
  if (EDIT.always) EDIT.always();
  if (EDIT.on) EDIT.tick(dt);
  setFrameNo(frameNo + 1);
  if (frameNo % 3 === 1) renderer.shadowMap.needsUpdate = true;
  if (frameNo % QUALITY[perf.level].every === 0) renderReflection();
  renderer.setRenderTarget(looks[LOOK].pixel ? PAINT.rtPix : PAINT.rt); renderer.render(scene, camera);
  renderer.setRenderTarget(null); renderer.render(PAINT.scene, PAINT.cam);
  requestAnimationFrame(frame);
}
export function startFrames() {
  if (!window.holdFirstFrame) requestAnimationFrame(frame);
}
