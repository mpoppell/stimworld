/* ThingCard (organism)
   For: what an opened place or thing shows in the Blueprint's tree: its details, notes, connections, tasks and files.
   Remember: details are only read here. ThingSheet changes them. */
import type { ReactNode } from "react";
import { Button } from "../atoms/Button";
import { Chip } from "../atoms/Chip";
import { AddField } from "../molecules/AddField";
import { FactList } from "../molecules/FactList";
import { revealThing } from "../state/blueprint";
import { shortDate } from "../state/dates";
import { openDialog } from "../state/dialogs";
import { safeHref } from "../state/links";
import { useStore } from "../state/store";
import { addTaskAt, tiesOf } from "../state/thing-connect";
import { allFields, type FieldDef, isFilled } from "../state/thing-fields";
import { tasksAt } from "../state/things";
import type { Thing } from "../state/types";
import { Files } from "./Files";
import { TaskList } from "./TaskList";
import styles from "./ThingCard.module.css";

function shown(f: FieldDef, value: unknown): ReactNode {
  const text = String(value), link = f.type === "url" ? safeHref(value) : null;
  if (link) return <a href={link} target="_blank" rel="noopener">Open</a>;
  if (f.type === "date") return shortDate(text);
  if (f.key === "cost") return `$${Number(value).toLocaleString()}`;
  return f.choices?.find(([v]) => v === text)?.[1] ?? text;
}

export type ThingCardProps = { thing: Thing; readOnly?: boolean };  // readOnly: no connecting, adding tasks or files

export function ThingCard({ thing: t, readOnly }: ThingCardProps) {
  useStore();
  const details = t.details ?? {}, tasks = tasksAt(t.id);
  const facts = allFields().filter((f) => isFilled(details, f)).map((f) => ({ name: f.name, value: shown(f, details[f.key]) }));
  const ties = tiesOf(t.id).flatMap((g) => g.ties.map(({ tie, other }) => ({ id: tie.id, name: g.name, other })));
  const listed = [...tasks.filter((i) => i.status === "open"), ...tasks.filter((i) => i.status === "done")];
  return (
    <div className={styles.card}>
      {facts.length > 0 && <FactList facts={facts} />}
      {details.notes ? <p className={styles.notes}>{String(details.notes)}</p> : null}
      {ties.length > 0 && (
        <div className={styles.row}>
          {ties.map((x) => <Chip key={x.id} icon="hub" title={`Show ${x.other.name}`} onClick={() => revealThing(x.other.id)}>{x.name}: {x.other.name}</Chip>)}
        </div>
      )}
      <div className={styles.row}>
        <Button kind="text" icon="account_tree" onClick={() => openDialog("outline", { from: { kind: "thing", id: t.id } })}>Connections</Button>
        {!readOnly && <Button kind="text" icon="add_link" onClick={() => openDialog("connect", { from: { kind: "thing", id: t.id, title: t.name } })}>Connect</Button>}
      </div>
      {listed.length > 0 && <TaskList tasks={listed} />}
      {!readOnly && <AddField label={`Add a task for ${t.name}`} onAdd={(title) => addTaskAt(t, title)} />}
      {!readOnly && <Files owner={`thing:${t.id}`} title={t.name} />}
    </div>
  );
}
