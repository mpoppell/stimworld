import type { Examples } from "../../gallery/examples";
import { TimerTile } from "./TimerTile";

const nothing = () => {};
export default {
  Running: <TimerTile heading="Focus" task="Paint the fence" clock="12:04" round={[2, 4]} onPause={nothing} onSkip={nothing} onStop={nothing} />,
  Paused: <TimerTile heading="Focus, paused" task="Paint the fence" clock="12:04" round={[2, 4]} onResume={nothing} onSkip={nothing} onStop={nothing} />,
  Waiting: <TimerTile heading="Round done" task="Paint the fence" round={[2, 4]} next={{ text: "Start short break", onClick: nothing }} onStop={nothing} />,
  "A plain timer": <TimerTile heading="Timer" task="General" clock="1:04:05" onPause={nothing} onStop={nothing} />,
} satisfies Examples;
