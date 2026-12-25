/* Outline (organism)
   For: everything connected to a task, thing or meeting, and what's connected to that, a level at a time.
   Remember: each level is asked for as it's opened. On a phone it goes one level at a time, with a Back button. The server leaves out where you came from and marks what's already shown. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Hint } from "../atoms/Hint";
import { Label } from "../atoms/Label";
import { Dialog } from "../molecules/Dialog";
import { OutlineRow } from "../molecules/OutlineRow";
import { useAnswers } from "../state/answers";
import { END_ICON, type OutlineAnswer } from "../state/connect";
import { closeDialog, type DialogProps, openDialog, openEnd } from "../state/dialogs";
import { useIsPhone } from "../state/screen";
import styles from "./Outline.module.css";

const nameOf = (end: { kind: string; id: number }) => `${end.kind}:${end.id}`;

type End = OutlineAnswer["top"];
/** On a phone, a row stepped into: the levels go one at a time, with a way back. */
type Step = (end: End, path: string[]) => void;

/** One level: its groups, each a list of rows. `path` is every row above it, from the top. */
function Level({ groups, path, onStep }: { groups: OutlineAnswer["groups"]; path: string[]; onStep?: Step }) {
  if (!groups.length) return <Hint>Nothing connected yet.</Hint>;
  return (
    <div className={styles.level}>
      {groups.map((g) => (
        <section key={g.label} className={styles.group}>
          <Label>{`${g.label} (${g.count})`}</Label>
          <ul>{g.rows.map((r) => <Row key={nameOf(r.end)} row={r} path={path} onStep={onStep} />)}</ul>
        </section>
      ))}
    </div>
  );
}

function Row({ row: r, path, onStep }: { row: OutlineAnswer["groups"][0]["rows"][0]; path: string[]; onStep?: Step }) {
  const [open, setOpen] = useState(false);
  const more = !r.shown_above && r.inside > 0;
  const note = [r.end.sub, r.shown_above ? "shown above" : r.inside ? `${r.inside} inside` : null].filter(Boolean).join(" · ");
  return (
    <OutlineRow icon={END_ICON[r.end.kind]} title={r.end.title} note={note} open={open} onOpen={() => openEnd(r.end)} step={Boolean(onStep)}
      onToggle={more ? () => (onStep ? onStep(r.end, path) : setOpen(!open)) : undefined}>
      <Under end={r.end} path={path} />
    </OutlineRow>
  );
}

function Under({ end, path, onStep }: { end: End; path: string[]; onStep?: Step }) {
  const all = [...path, nameOf(end)];
  const [answers] = useAnswers<OutlineAnswer>([`api/outline/${end.kind}/${end.id}?from=${path[path.length - 1]}&seen=${all.join(",")}`]);
  return answers && <Level groups={answers[0].groups} path={all} onStep={onStep} />;
}

export function Outline({ from }: DialogProps["outline"]) {
  const [answers] = useAnswers<OutlineAnswer>([`api/outline/${from.kind}/${from.id}`]);
  const phone = useIsPhone();
  const [steps, setSteps] = useState<{ end: End; path: string[] }[]>([]);  // on a phone, the rows stepped into
  if (!answers) return null;
  const { top, groups } = answers[0];
  const here = steps[steps.length - 1], above = steps.length > 1 ? steps[steps.length - 2].end.title : top.title;
  const step: Step = (end, path) => setSteps([...steps, { end, path }]);
  const connect = () => openDialog("connect", { from: { ...from, title: top.title }, then: () => openDialog("outline", { from }) });
  return (
    <Dialog title={top.title} onClose={closeDialog} phone="full" foot={<Button kind="tonal" icon="add_link" onClick={connect}>Connect</Button>}>
      <Help>{[top.sub, "Open a row to see what's connected to it."].filter(Boolean).join(" · ")}</Help>
      {!phone && <Level groups={groups} path={[nameOf(from)]} />}
      {phone && (here ? (
        <div className={styles.level}>
          <div className={styles.back}>
            <Button kind="text" icon="arrow_back" onClick={() => setSteps(steps.slice(0, -1))}>{`Back to ${above}`}</Button>
            <h3 className={styles.here}>{here.end.title}</h3>
          </div>
          <Under key={nameOf(here.end)} end={here.end} path={here.path} onStep={step} />
        </div>
      ) : <Level groups={groups} path={[nameOf(from)]} onStep={step} />)}
    </Dialog>
  );
}
