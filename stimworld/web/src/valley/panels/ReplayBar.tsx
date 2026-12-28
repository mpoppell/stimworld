/* ReplayBar (panel)
   For: the bar at the bottom while a week replays: which week, play and pause, speed, a timeline marked with the days, the time and the supplies so far.
   Remember: what each control does is given to it (onPlay, onSeek…), since the replay itself is a tool. The end card shows once the week is over. */
import { useValley } from "../world/changes";
import { clockLabel, endOf, REPLAY, SPEEDS, suppliesAt } from "../world/replay";
import { Panel } from "../atoms/Panel";
import { PanelButton } from "../atoms/PanelButton";
import styles from "./ReplayBar.module.css";
import { ReplayCard } from "./ReplayCard";

export type ReplayBarProps = {
  onPlay: () => void; onSeek: (at: number) => void; onSpeed: (speed: (typeof SPEEDS)[number]) => void;
  onWeek: (by: -1 | 1) => void; onClose: () => void;
};
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function ReplayBar({ onPlay, onSeek, onSpeed, onWeek, onClose }: ReplayBarProps) {
  useValley();
  if (!REPLAY.on) return null;
  const w = REPLAY.data;
  const weekLabel = w ? new Date(`${w.week}T12:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "long" }) : "";
  return (
    <>
      {w && REPLAY.ended && <ReplayCard week={w} />}
      <Panel as="section" id="replayBar" className={styles.bar} role="toolbar" aria-label="Replay of the week">
        <div className={styles.top}>
          <PanelButton size="compact" aria-label="The week before" onClick={() => onWeek(-1)} disabled={REPLAY.loading}>‹</PanelButton>
          <span className={styles.week}>{w ? `${w.this_week ? "This week" : "Week of"} ${weekLabel}` : "Replay"}</span>
          <PanelButton size="compact" aria-label="The week after" onClick={() => onWeek(1)} disabled={REPLAY.loading || !w || w.this_week}>›</PanelButton>
          <span className={styles.now} aria-live="off">{REPLAY.loading ? "Loading the week…" : REPLAY.error || (w ? clockLabel(REPLAY.at) : "")}</span>
          {w && <span className={styles.supplies}>Supplies <b>{suppliesAt(w, REPLAY.at)}</b></span>}
          <PanelButton size="compact" onClick={onClose}>Close</PanelButton>
        </div>
        {w && (
          <div className={styles.controls}>
            <PanelButton kind="main" size="compact" onClick={onPlay}>{REPLAY.playing ? "Pause" : REPLAY.ended ? "Again" : "Play"}</PanelButton>
            <div className={styles.speeds} role="group" aria-label="Speed">
              {SPEEDS.map((s) => <button key={s} type="button" aria-pressed={REPLAY.speed === s} onClick={() => onSpeed(s)}>{s}×</button>)}
            </div>
            <div className={styles.line}>
              <input type="range" min={0} max={endOf(w)} step={0.25} value={REPLAY.at} aria-label="When in the week" aria-valuetext={clockLabel(REPLAY.at)}
                onChange={(e) => onSeek(Number(e.target.value))} style={{ width: `${(endOf(w) / 168) * 100}%` }} />
              <div className={styles.days} aria-hidden="true">{DAYS.map((d) => <span key={d}>{d}</span>)}</div>
            </div>
          </div>
        )}
      </Panel>
    </>
  );
}
