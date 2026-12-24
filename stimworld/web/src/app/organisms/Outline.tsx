/* Outline (organism)
   For: everything connected to a task, thing or meeting, and what's connected to that, a level at a time.
   Remember: each level is asked for as it's opened. The server leaves out where you came from and marks what's already shown. */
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
import styles from "./Outline.module.css";

const nameOf = (end: { kind: string; id: number }) => `${end.kind}:${end.id}`;

/** One level: its groups, each a list of rows. `path` is every row above it, from the top. */
function Level({ groups, path }: { groups: OutlineAnswer["groups"]; path: string[] }) {
  if (!groups.length) return <Hint>Nothing connected yet.</Hint>;
  return (
    <div className={styles.level}>
      {groups.map((g) => (
        <section key={g.label} className={styles.group}>
          <Label>{`${g.label} (${g.count})`}</Label>
          <ul>{g.rows.map((r) => <Row key={nameOf(r.end)} row={r} path={path} />)}</ul>
        </section>
      ))}
    </div>
  );
}

function Row({ row: r, path }: { row: OutlineAnswer["groups"][0]["rows"][0]; path: string[] }) {
  const [open, setOpen] = useState(false);
  const more = !r.shown_above && r.inside > 0;
  const note = [r.end.sub, r.shown_above ? "shown above" : r.inside ? `${r.inside} inside` : null].filter(Boolean).join(" · ");
  return (
    <OutlineRow icon={END_ICON[r.end.kind]} title={r.end.title} note={note} open={open} onOpen={() => openEnd(r.end)} onToggle={more ? () => setOpen(!open) : undefined}>
      <Under end={r.end} path={path} />
    </OutlineRow>
  );
}

function Under({ end, path }: { end: OutlineAnswer["top"]; path: string[] }) {
  const all = [...path, nameOf(end)];
  const [answers] = useAnswers<OutlineAnswer>([`api/outline/${end.kind}/${end.id}?from=${path[path.length - 1]}&seen=${all.join(",")}`]);
  return answers && <Level groups={answers[0].groups} path={all} />;
}

export function Outline({ from }: DialogProps["outline"]) {
  const [answers] = useAnswers<OutlineAnswer>([`api/outline/${from.kind}/${from.id}`]);
  if (!answers) return null;
  const { top, groups } = answers[0];
  const connect = () => openDialog("connect", { from: { ...from, title: top.title }, then: () => openDialog("outline", { from }) });
  return (
    <Dialog title={top.title} onClose={closeDialog} foot={<Button kind="tonal" icon="add_link" onClick={connect}>Connect</Button>}>
      <Help>{[top.sub, "Open a row to see what's connected to it."].filter(Boolean).join(" · ")}</Help>
      <Level groups={groups} path={[nameOf(from)]} />
    </Dialog>
  );
}
