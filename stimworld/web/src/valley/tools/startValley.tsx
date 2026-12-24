/* startValley (tool)
   For: putting the valley on the page: its scene in React, then the last touches, the live data and the first frame.
   Remember: frame draws the picture, not React, because each look paints over it. */
import { createRoot } from "@react-three/fiber";
import { camera, canvas, host, renderer, scene, showPicture } from "../world/renderer";
import { hideLoading, sharpen } from "./finish";
import { startFrames } from "./frame";
import { startLive } from "./live";
import { Valley } from "./Valley";

export function startValley() {
  showPicture();
  const root = createRoot(canvas);
  root.configure({
    gl: renderer, scene, camera, frameloop: "never", dpr: renderer.getPixelRatio(), size: { width: host.clientWidth, height: host.clientHeight, top: 0, left: 0 },
    shadows: { enabled: renderer.shadowMap.enabled, type: renderer.shadowMap.type },
    legacy: true, linear: true, flat: true, // colours stay exactly as they're written
  });
  canvas.removeAttribute("style"); // the page sizes it, not React
  root.render(<Valley />);
  hideLoading();
  startLive();
  sharpen();
  startFrames();
}
