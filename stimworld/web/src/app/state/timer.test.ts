import { expect, test } from "vitest";
import { setState } from "./store";
import { timerHeading } from "./timer";
import type { State } from "./types";

const show = (timer: Record<string, unknown>) => setState({ timer, items: [] } as unknown as State);

test("the heading says when a meeting has paused or held the pomodoro, and when it's over", () => {
  show({ status: "paused", phase: "focus", phase_name: "Focus", mode: "pomodoro" });
  expect(timerHeading()).toBe("Focus, paused");
  show({ status: "paused", phase: "focus", phase_name: "Focus", mode: "pomodoro", meeting: { title: "Stand-up", status: "on", held: false } });
  expect(timerHeading()).toBe("Paused for a meeting");
  show({ status: "waiting", next: "focus", mode: "pomodoro", meeting: { title: "Stand-up", status: "on", held: true } });
  expect(timerHeading()).toBe("Waiting for a meeting");
  show({ status: "paused", phase: "focus", phase_name: "Focus", mode: "pomodoro", meeting: { title: "Stand-up", status: "over", held: false } });
  expect(timerHeading()).toBe("Meeting's over");
});
