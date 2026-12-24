/* TaskCard (panel)
   For: everything about one task, and what you can do with it.
   Remember: to change a task itself, such as its due date, open Stimworld. */
import { useValley } from "../world/changes";
import { shift } from "../world/chosen";
import { DATA, earns, STAGE } from "../world/day";
import type { Task } from "../world/types";
import { PanelButton } from "../atoms/PanelButton";
import { Actions } from "../molecules/Actions";
import { Facts } from "../molecules/Facts";
import { act } from "./act";
import { CardHead } from "./CardHead";

export function TaskCard({ task: t }: { task: Task }) {
  useValley();
  const done = t.stage === "built", earn = `${earns(t)} ${earns(t) === 1 ? "supply" : "supplies"}`;
  const rows = [
    [done ? "Earned" : "Earns", done ? earn : `${earn} when it's done`], ["Stream", t.stream], t.source && ["From", t.source],
    t.importance && t.importance !== "normal" && ["Importance", t.importance[0].toUpperCase() + t.importance.slice(1)],
    t.overdue && ["Overdue", "Yes"], t.carried && ["Carried over", "From an earlier day"], t.minutes && ["Time on it", `${t.minutes} min`],
    ["Stage", STAGE[t.stage]], t.due && ["Due", t.due], t.estimate && ["Estimate", `${t.estimate} min`],
    t.subtasks && ["Subtasks", `${t.subtasks.filter(Boolean).length} of ${t.subtasks.length} done`], t.waiting && ["Waiting on", t.waiting],
    ...DATA.tasks.filter((o) => (o.blocks || []).includes(t.id)).map((o) => ["Needs first", `${o.title}${o.stage === "built" ? " (done)" : ""}`]),
  ].filter(Boolean) as [string, string][];
  return (
    <>
      <CardHead kind={`${t.ctx === "home" ? "Home district" : "Work district"}${t.focus ? ", in focus" : ""}`} title={t.title} />
      <Facts rows={rows} />
      <Actions>
        {done ? <PanelButton onClick={() => act("reopen", t.id)}>Reopen</PanelButton> : (
          <>
            <PanelButton kind="main" onClick={() => act("done", t.id)}>Finish it</PanelButton>
            <PanelButton onClick={() => act("shift", t.id)}>{shift?.id === t.id ? "Stop the shift" : "Start a 25 min shift"}</PanelButton>
            <PanelButton onClick={() => act("focus", t.id)}>{t.focus ? "Take out of focus" : "Focus on it"}</PanelButton>
          </>
        )}
      </Actions>
    </>
  );
}
