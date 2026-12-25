/* TaskConnections (organism)
   For: everything a task is connected to, in groups, with ways to add and remove each.
   Remember: things and meetings are asked for separately, so they arrive a moment after the rest. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Label } from "../atoms/Label";
import { Tick } from "../atoms/Tick";
import { AddField } from "../molecules/AddField";
import { ConnectionGroup } from "../molecules/ConnectionGroup";
import { ConnectionRow } from "../molecules/ConnectionRow";
import { eventWhen } from "../state/agenda";
import { useAnswers } from "../state/answers";
import { act } from "../state/api";
import { disconnect, END_ICON, type OutlineAnswer } from "../state/connect";
import { dayName } from "../state/dates";
import { openDialog, openEnd } from "../state/dialogs";
import { openTask, openThing } from "../state/sheet";
import { useStore } from "../state/store";
import { addSubtask, linkGroups, removeLink } from "../state/task-links";
import { completeTask, restoreTask } from "../state/tasks";
import { kindOf, thingById, thingPath } from "../state/things";
import type { Item, Link } from "../state/types";
import { AsanaTaskRow } from "./AsanaTaskRow";
import styles from "./TaskConnections.module.css";
import { ToGet } from "./ToGet";

/** readOnly: only what it's connected to, without buttons, for an account that can't change connections.
    connect: with readOnly, a Connect button too, for an Assigned account's own task (it connects only to what it sees). */
export function TaskConnections({ item, readOnly, connect }: { item: Item; readOnly?: boolean; connect?: boolean }) {
  const { S } = useStore();
  const [answers] = useAnswers<OutlineAnswer>([`api/outline/task/${item.id}`], S.change, { quiet: true });
  const others = (answers?.[0].groups ?? []).filter((g) => g.kind !== "get").map((g) => ({ ...g, rows: g.rows.filter((r) => r.end.kind !== "task" && !(g.kind === "where" && r.end.id === item.thing_id)) })).filter((g) => g.rows.length);
  const at = thingById(item.thing_id), groups = linkGroups(item), progress = item.subtask_progress;
  const from = { kind: "task", id: item.id, title: item.title } as const;
  if (readOnly) {
    const tasks = groups.flatMap((g) => g.links.filter((l) => !l.event).map((l) => ({ g, l })));
    return (
      <section className={styles.connections}>
        <div className={styles.head}>
          <span className={styles.title}><Label>Connections</Label></span>
          {connect && <Button kind="text" icon="add_link" onClick={() => openDialog("connect", { from })}>Connect</Button>}
        </div>
        {!others.length && !tasks.length && !at && <Help small>Nothing connected.</Help>}
        {at && <ConnectionGroup title="At"><ConnectionRow icon={kindOf(at).icon} title={at.name} /></ConnectionGroup>}
        {others.map((g) => <ConnectionGroup key={g.label} title={g.label}>{g.rows.map(({ end }) => <ConnectionRow key={`${end.kind}${end.id}`} icon={END_ICON[end.kind]} title={end.title} note={end.sub} />)}</ConnectionGroup>)}
        {tasks.length > 0 && <ConnectionGroup title="Tasks">{tasks.map(({ l }) => <ConnectionRow key={l.link} title={l.title} done={l.status !== "open"} />)}</ConnectionGroup>}
      </section>
    );
  }
  return (
    <section className={styles.connections}>
      <div className={styles.head}>
        <span className={styles.title}><Label>Connections</Label></span>
        <Button kind="text" icon="account_tree" onClick={() => openDialog("outline", { from })}>Show all</Button>
        <Button kind="text" icon="inventory_2" onClick={() => act("POST", `api/things/from-task/${item.id}`, undefined, `Added ${item.title} to the Blueprint, on the wish list`)}>Make a thing</Button>
        <Button kind="text" icon="add_link" onClick={() => openDialog("connect", { from })}>Connect</Button>
      </div>
      {item.to_get?.length > 0 && <ToGet item={item} />}
      {others.map((g) => (
        <ConnectionGroup key={g.label} title={g.label}>
          {g.rows.map(({ end, connection }) => (
            <ConnectionRow key={`${end.kind}${end.id}`} icon={END_ICON[end.kind]} title={end.title} note={end.sub} onOpen={() => openEnd(end)}
              onRemove={connection ? () => { disconnect(connection); } : undefined} />
          ))}
        </ConnectionGroup>
      ))}
      {at && (
        <ConnectionGroup title="At">
          <ConnectionRow icon={kindOf(at).icon} title={at.name} note={thingPath(at.id).slice(0, -1).slice(-2).join(" › ")} tooltip={`Open ${at.name}`} onOpen={() => openThing(at.id)}
            onRemove={() => { act("POST", `api/items/${item.id}/where`, { thing_id: null }, `${item.title} isn't at ${at.name} any more`); }} />
        </ConnectionGroup>
      )}
      {!groups.length && !at && <Help small>Put it at a place or thing, add subtasks, a dependency or what it leads to, or link it to another task. You can also drag one task onto another and hold.</Help>}
      {groups.map((g) => (
        <ConnectionGroup key={g.kind} title={g.kind === "subtask" && progress ? `${g.name}, ${progress.done} of ${progress.total} done` : g.name}
          after={g.kind === "subtask" && <AddField label="Add a subtask" onAdd={(title) => addSubtask(item, title)} />}>
          {g.links.map((link) => <LinkRow key={link.link} link={link} />)}
          {g.theirs.map((task) => <AsanaTaskRow key={task.gid} task={task} icon={g.icon} />)}
        </ConnectionGroup>
      ))}
    </section>
  );
}

/** Another task, with a tick to finish it from here, or a calendar event it leads to. */
function LinkRow({ link }: { link: Link }) {
  const { S } = useStore();
  const tag = link.origin === "asana" ? { text: "Asana", title: "In Asana too: changes here go to Asana" } : undefined;
  if (link.event) {
    const before = link.event.lead_days ? `, planned ${link.event.lead_days} day${link.event.lead_days > 1 ? "s" : ""} before` : "";
    return <ConnectionRow icon="event" title={link.event.title} note={`${eventWhen(link.event)}${before}`} tag={tag} onRemove={() => removeLink(link)} />;
  }
  const done = link.status !== "open", task = S.items.find((i) => i.id === link.other) ?? { id: link.other, title: link.title };
  return (
    <ConnectionRow title={link.title} note={link.planned_day && !done ? dayName(link.planned_day) : undefined} done={done} tag={tag} tooltip={link.kind === "depends_on" && !done ? "Waiting for this" : undefined}
      lead={<Tick size="small" done={done} label={`${done ? "Restore" : "Complete"} ${link.title}`} onClick={() => (done ? restoreTask(task) : completeTask(task))} />}
      onOpen={() => openTask(link.other)} onRemove={() => removeLink(link)} />
  );
}
