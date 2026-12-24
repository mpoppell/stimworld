/* Wall (page)
   For: today's tasks and the timer in big letters, for a screen on the wall.
   Remember: it has to be readable from across the room, so leave out what isn't needed there. */
import { Button } from "../atoms/Button";
import { Hint } from "../atoms/Hint";
import { TaskList } from "../organisms/TaskList";
import { act } from "../state/api";
import { clock, now, timeOfDay, todayIso } from "../state/dates";
import { inContext } from "../state/filters";
import { label } from "../state/names";
import { useStore } from "../state/store";
import { useEvery } from "../state/ticks";
import { startTimer, timerHeading, timerItem, timerSeconds } from "../state/timer";
import styles from "./Wall.module.css";

function Time() { useEvery(1000); return timeOfDay(now()); }
function TimeLeft() { useEvery(1000); return clock(timerSeconds()); }

function BigTimer() {
  const { status, next, phase_name: phase } = useStore().S.timer;
  const task = timerItem();
  if (status === "idle") {
    return (
      <div className={styles.timer}>
        <div className={styles.phase}>No timer running</div>
        <Button kind="filled" size="large" icon="play_arrow" onClick={() => startTimer("pomodoro")}>Start pomodoro</Button>
      </div>
    );
  }
  const running = status === "running", waiting = status === "waiting";
  return (
    <div className={styles.timer}>
      <div className={styles.clock}>{waiting ? "–" : <TimeLeft />}</div>
      <div className={styles.phase}>{`${waiting ? timerHeading() : phase}${task ? `: ${task.title}` : ""}`}</div>
      {waiting ? <Button kind="filled" size="large" onClick={() => act("POST", "api/timer/next")}>{next === "focus" ? "Start focus" : "Start break"}</Button> : (
        <Button kind="tonal" size="large" icon={running ? "pause" : "play_arrow"} onClick={() => act("POST", `api/timer/${running ? "pause" : "resume"}`)}>
          {running ? "Pause" : "Resume"}
        </Button>
      )}
    </div>
  );
}

export function Wall() {
  const { S } = useStore();
  const items = S.items.filter(inContext), today = items.filter((i) => i.today);
  const done = items.filter((i) => i.status === "done" && (i.completed_at ?? "") >= `${todayIso()}T00:00`);
  return (
    <div className={styles.wall}>
      <div>
        <div className={styles.now}><Time /></div>
        <div className={styles.context}>{`${label(S.context.context)}, ${today.length} to do today`}</div>
        {today.length || done.length ? <div data-zone="wall"><TaskList look="wall" noTimer tasks={[...today, ...done]} /></div>
          : <Hint>All clear for today.</Hint>}
      </div>
      <BigTimer />
      <div className={styles.leave}><Button kind="tonal" icon="close" href="#/today">Leave wall view</Button></div>
    </div>
  );
}
