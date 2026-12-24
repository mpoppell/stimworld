/* TimerControls (organism)
   For: starting the timer from the top bar, and running it from there.
   Remember: the server keeps the time. This only shows it. On a phone, the Pomodoro button loses its word while there's something to undo, to make room. */
import { Button } from "../atoms/Button";
import { IconButton } from "../atoms/IconButton";
import { TimerTile } from "../molecules/TimerTile";
import { act } from "../state/api";
import { clock } from "../state/dates";
import { useIsPhone } from "../state/screen";
import { useStore } from "../state/store";
import { useEvery } from "../state/ticks";
import { startTimer, timerHeading, timerItem, timerSeconds } from "../state/timer";
import { undoable } from "../state/undo";
import styles from "./TimerControls.module.css";

function TimeLeft() { useEvery(1000); return clock(timerSeconds()); }
const press = (what: string, ok?: string) => () => act("POST", `api/timer/${what}`, undefined, ok);

export function TimerControls() {
  const { S: { timer } } = useStore(), phone = useIsPhone();
  const { status, next } = timer, pomodoro = timer.mode === "pomodoro", waiting = status === "waiting";
  return (
    <div className={styles.timer} aria-live="polite">
      {status === "idle" ? (
        <>
          {phone && undoable() ? <IconButton kind="tonal" icon="play_arrow" label="Start a pomodoro (P)" onClick={() => startTimer("pomodoro")} />
            : <Button kind="tonal" icon="play_arrow" title="Start a pomodoro (P)" onClick={() => startTimer("pomodoro")}>Pomodoro</Button>}
          <IconButton icon="timer" label="Start a plain timer" onClick={() => startTimer("timer")} />
        </>
      ) : (
        <TimerTile heading={timerHeading()} task={timerItem()?.title ?? (timer.intent || (pomodoro ? "No task chosen" : "General"))}
          round={pomodoro ? [timer.round, timer.rounds] : undefined} clock={waiting ? undefined : <TimeLeft />}
          onPause={status === "running" ? press("pause") : undefined} onResume={status === "paused" ? press("resume") : undefined}
          next={waiting ? { text: next === "focus" ? "Start focus" : `Start ${next === "long_break" ? "long" : "short"} break`, onClick: press("next") } : undefined}
          onSkip={pomodoro && !waiting ? press("skip") : undefined} onStop={press("stop", "Timer stopped")} />
      )}
    </div>
  );
}
