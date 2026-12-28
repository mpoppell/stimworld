/* beacon (molecule)
   For: the week's replay: a lantern post for each task finished (gold), a dimmer one for a task that slipped (terracotta), and a ring on the ground for focus time.
   Remember: the replay rises and fades these by scale, so each stands on its own feet at 0, 0, 0. */
import * as THREE from "three";
import type { Model } from "../world/types";
import { addAt, box, mesh } from "../atoms/mesh";
import { PAL } from "../atoms/palette";

/** A post with a glowing cap. Taller for more important work. */
export function beacon(kind: "done" | "slipped", importance = "normal"): Model {
  const g = new THREE.Group(), tall = { low: 60, normal: 75, high: 92, critical: 110 }[importance] ?? 75;
  g.add(box(6, tall, 6, PAL.sepia, 0, tall / 2, 0, { wood: true }));
  addAt(g, mesh(new THREE.OctahedronGeometry(kind === "done" ? 15 : 11, 0), kind === "done" ? PAL.gold : PAL.terra, { glow: kind === "done" }), 0, tall + 12, 0);
  return g;
}

/** A flat glowing ring, for a district while you were in focus there. */
export function focusRing(r = 120): Model {
  const ring = mesh(new THREE.TorusGeometry(r, 6, 6, 40), PAL.cyan, { glow: true });
  ring.rotation.x = Math.PI / 2;
  const g = new THREE.Group();
  addAt(g, ring, 0, 2, 0);
  return g;
}
