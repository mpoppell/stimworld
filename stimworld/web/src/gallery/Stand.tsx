/** A plain stand for one 3D model. Drag it to turn the model. It's drawn when it's first scrolled to, and all stands
    share the valley's one renderer, since a browser allows only a few. */
import { useEffect, useRef, type PointerEvent, type ReactElement } from "react";
import { createRoot } from "@react-three/fiber";
import * as THREE from "three";
import { PAL } from "../valley/atoms/palette";
import { canvas as drawing, renderer } from "../valley/world/renderer";
import styles from "./Stand.module.css";

const SIZE = 240, SHARP = 2;

function build(children: ReactElement, shown: CanvasRenderingContext2D) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 1, 20000), sun = new THREE.DirectionalLight(PAL.beige, 3);
  scene.background = new THREE.Color(PAL.offWhite); sun.position.set(-1, 2, 1.5);
  scene.add(new THREE.HemisphereLight(PAL.water2, PAL.emerald, 2), sun);
  const root = createRoot(document.createElement("canvas"));
  root.configure({ gl: renderer, scene, camera, frameloop: "never", dpr: SHARP, size: { width: SIZE, height: SIZE, top: 0, left: 0 }, legacy: true, linear: true, flat: true });
  const model = new THREE.Group();
  root.render(<primitive object={model}>{children}</primitive>);
  const ball = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
  const far = ball.radius / Math.sin(THREE.MathUtils.degToRad(15));
  const draw = (turn: number) => {
    camera.position.set(Math.sin(turn) * 0.9, 0.44, Math.cos(turn) * 0.9).multiplyScalar(far).add(ball.center); camera.lookAt(ball.center);
    renderer.setPixelRatio(SHARP); renderer.setSize(SIZE, SIZE, false); renderer.render(scene, camera);
    shown.drawImage(drawing, 0, 0);
  };
  return { draw, clear: () => root.unmount() };
}

export function Stand({ children }: { children: ReactElement }) {
  const shown = useRef<HTMLCanvasElement>(null), stand = useRef<ReturnType<typeof build>>(null), turn = useRef(0.6);
  useEffect(() => {
    const watch = new IntersectionObserver(([seen]) => {
      if (!seen.isIntersecting) return;
      watch.disconnect(); stand.current = build(children, shown.current!.getContext("2d")!); stand.current.draw(turn.current);
    });
    watch.observe(shown.current!);
    return () => { watch.disconnect(); stand.current?.clear(); };
  }, []);
  const drag = (e: PointerEvent) => { if (e.buttons) stand.current?.draw((turn.current -= e.movementX / 100)); };
  return <canvas ref={shown} className={styles.stand} width={SIZE * SHARP} height={SIZE * SHARP} onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={drag} />;
}
