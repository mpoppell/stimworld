/* TimerTile (molecule)
   For: the running timer in the top bar: what it's for, how long is left, and its buttons.
   Remember: it leaves out the words on a narrow screen, so the clock and buttons have to be enough. */
import type { ReactNode } from "react";
import { Button } from "../atoms/Button";
import { IconButton } from "../atoms/IconButton";
import styles from "./TimerTile.module.css";

export type TimerTileProps = {
  heading: string;
  task: string;
  /** The time to show. Leave it out while waiting to start the next part. */
  clock?: ReactNode;
  /** Which round of how many, for a pomodoro. */
  round?: [now: number, of: number];
  onPause?: () => void;
  onResume?: () => void;
  onSkip?: () => void;
  onStop: () => void;
  /** The button that starts the next part, while waiting. */
  next?: { text: string; onClick: () => void };
};

export function TimerTile({ heading, task, clock, round, onPause, onResume, onSkip, onStop, next }: TimerTileProps) {
  const button = (icon: string, label: string, onClick?: () => void) => onClick && <IconButton icon={icon} label={label} size={36} kind="onColour" onClick={onClick} />;
  return (
    <div className={styles.tile}>
      <div className={styles.what}>
        <b>{heading}{round && (
          <span className={styles.rounds} role="img" aria-label={`Round ${round[0]} of ${round[1]}`}>
            {Array.from({ length: round[1] }, (_, i) => <i key={i} className={i < round[0] ? styles.on : undefined} />)}
          </span>
        )}</b>
        <small>{task}</small>
      </div>
      {clock !== undefined && <span className={styles.clock}>{clock}</span>}
      {button("pause", "Pause", onPause)}
      {button("play_arrow", "Resume", onResume)}
      {next && <Button kind="filled" onClick={next.onClick}>{next.text}</Button>}
      {button("skip_next", "Skip to the next phase", onSkip)}
      {button("stop", "Stop", onStop)}
    </div>
  );
}
