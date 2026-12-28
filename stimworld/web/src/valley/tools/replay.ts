/* replay (tool)
   For: playing a week back in the valley: markers rise where work was finished, rings glow where you were in focus, slips fade,
   builds show as notes, and the sky turns through each day and night.
   Remember: the week's data and playhead live in world/replay; this places the markers and moves them each frame (tickReplay, from frame).
   Each stream has one plot on its own bank (land/plots), so a stream's work gathers in one place. */
import * as THREE from "three";
import { changed } from "../world/changes";
import { height } from "../world/hills";
import { liveApi } from "../world/live";
import { scene } from "../world/renderer";
import { endOf, hourOf, REPLAY, SECONDS_A_DAY, type ReplayEvent, type ReplayWeek, type SPEEDS } from "../world/replay";
import { PLOTS } from "../world/streets";
import { toast } from "../world/toast";
import type { Model } from "../world/types";
import { lightChosenTime, lightFor } from "../land/light";
import { beacon, focusRing } from "../molecules/beacon";

type Shown = { e: ReplayEvent; t: number; until: number; model: Model };
let group: THREE.Group | null = null, shown: Shown[] = [], last = 0, told = 0;

const nameNumber = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
/** The plot a stream's work stands on, and the spot for its n-th marker there. */
export function spotFor(ctx: "home" | "work", stream: string, n: number): [number, number] {
  const plots = PLOTS[ctx]?.length ? PLOTS[ctx] : PLOTS.home.length ? PLOTS.home : [[0, 0, 0]];
  const [x, z, ry] = plots[nameNumber(stream) % plots.length];
  const u = ((n % 5) - 2) * 40, v = (Math.floor(n / 5) % 4 - 1.5) * 40, c = Math.cos(ry), s = Math.sin(ry);
  return [x + u * c - v * s, z + u * s + v * c];
}

function lay(week: ReplayWeek) {
  group?.removeFromParent();
  group = new THREE.Group();
  shown = [];
  const count: Record<string, number> = {};
  for (const e of week.events) {
    if (e.kind === "built") { shown.push({ e, t: hourOf(e), until: hourOf(e), model: new THREE.Group() }); continue; }
    const ctx = e.ctx ?? "home", key = `${ctx}:${e.stream ?? "Other"}`, t = hourOf(e);
    const n = e.kind === "focus" ? 0 : (count[key] = (count[key] ?? -1) + 1);
    const model = e.kind === "focus" ? focusRing() : beacon(e.kind === "done" ? "done" : "slipped", e.importance);
    const [x, z] = spotFor(ctx, e.stream ?? "Other", n);
    model.position.set(x, height(x, z), z);
    model.visible = false;
    group.add(model);
    const until = e.kind === "done" ? 999 : e.kind === "focus" ? t + Math.max(0.5, (e.minutes ?? 0) / 60) : t + 20;
    shown.push({ e, t, until, model });
  }
  scene.add(group);
}

function builtNote(e: ReplayEvent): string {
  const bits = [e.roads ? `${e.roads} road${e.roads > 1 ? "s" : ""}` : "", e.plots ? `${e.plots} plot${e.plots > 1 ? "s" : ""} zoned` : "",
    ...(e.props ?? []).slice(0, 3).map((k) => `a ${k.replace(/[-_]/g, " ")}`)].filter(Boolean);
  return `Built: ${bits.join(", ") || `${e.added} thing${e.added === 1 ? "" : "s"}`}`;
}

/** Open the replay on a week (any day in it), this week if none. */
export async function openReplay(week?: string) {
  Object.assign(REPLAY, { on: true, loading: true, error: "", ended: false, playing: false, handled: {} });
  changed();
  try {
    const data: ReplayWeek = await liveApi(`api/game/replay${week ? `?week=${week}` : ""}`);
    lay(data);
    Object.assign(REPLAY, { data, at: 0, playing: true, loading: false });
    last = 0;
    seekReplay(0);
  } catch (e) {
    Object.assign(REPLAY, { loading: false, error: "The week couldn't be loaded from Stimworld." });
  }
  changed();
}

export function closeReplay() {
  group?.removeFromParent();
  group = null; shown = [];
  Object.assign(REPLAY, { on: false, data: null, playing: false, ended: false });
  lightChosenTime();
  changed();
}

/** Step to the week before (-1) or after (1). */
export function stepWeek(by: -1 | 1) {
  if (!REPLAY.data) return;
  const d = new Date(`${REPLAY.data.week}T12:00:00`);
  d.setDate(d.getDate() + 7 * by);
  openReplay(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
}

export function seekReplay(at: number) {
  if (!REPLAY.data) return;
  REPLAY.at = Math.max(0, Math.min(endOf(REPLAY.data), at));
  REPLAY.ended = REPLAY.at >= endOf(REPLAY.data);
  last = REPLAY.at;
  draw(false);
  changed();
}

export function setSpeed(speed: (typeof SPEEDS)[number]) { REPLAY.speed = speed; changed(); }

export function playPause() {
  if (!REPLAY.data) return;
  if (REPLAY.ended) seekReplay(0);
  REPLAY.playing = !REPLAY.playing;
  changed();
}

function draw(announce: boolean) {
  const at = REPLAY.at;
  for (const s of shown) {
    if (s.e.kind === "built") { if (announce && s.t > last && s.t <= at) toast(builtNote(s.e)); continue; }
    const on = at >= s.t && at < s.until;
    s.model.visible = on;
    if (!on) continue;
    if (s.e.kind === "done") { const k = Math.min(1, (at - s.t) / 0.6); s.model.scale.set(1, Math.max(0.05, k * (2 - k)), 1); }
    else if (s.e.kind === "slipped") s.model.scale.setScalar(Math.max(0.05, 1 - (at - s.t) / (s.until - s.t)));
    else s.model.scale.setScalar(1 + 0.08 * Math.sin(at * 9));
  }
  lightFor(at % 24);
}

/** Each frame: move the playhead on, and the valley with it. */
export function tickReplay(dt: number) {
  if (!REPLAY.on || !REPLAY.playing || !REPLAY.data) return;
  const end = endOf(REPLAY.data);
  REPLAY.at = Math.min(end, REPLAY.at + (dt * REPLAY.speed * 24) / SECONDS_A_DAY);
  draw(true);
  last = REPLAY.at;
  if (REPLAY.at >= end) { REPLAY.playing = false; REPLAY.ended = true; changed(); return; }
  if ((told += dt) > 0.12) { told = 0; changed(); } // the bar follows, a few times a second
}
