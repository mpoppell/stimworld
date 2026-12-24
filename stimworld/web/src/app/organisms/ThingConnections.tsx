/* ThingConnections (organism)
   For: where a place or thing is, what it holds, and what it's tied to.
   Remember: pressing one opens it here. Only ties can be removed here. Moving a thing is done with its "Inside". */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Label } from "../atoms/Label";
import { ConnectionGroup } from "../molecules/ConnectionGroup";
import { ConnectionRow } from "../molecules/ConnectionRow";
import { openDialog } from "../state/dialogs";
import { openThing } from "../state/sheet";
import { useStore } from "../state/store";
import { removeTie, tiesOf } from "../state/thing-connect";
import { kindOf, tasksAt, THING_STATUS, thingById, thingKids } from "../state/things";
import type { Thing } from "../state/types";
import styles from "./ThingConnections.module.css";

export function ThingConnections({ thing }: { thing: Thing }) {
  useStore();
  const parent = thingById(thing.parent_id), kids = thingKids(thing.id), ties = tiesOf(thing.id);
  const row = (t: Thing, note: string, onRemove?: () => void) => (
    <ConnectionRow key={t.id} icon={kindOf(t).icon} title={t.name} note={note} tooltip={`Open ${t.name}`} onOpen={() => openThing(t.id)} onRemove={onRemove} />
  );
  const about = (kid: Thing) => {
    const open = tasksAt(kid.id, true).filter((i) => i.status === "open").length;
    return [kindOf(kid).name, open > 0 && `${open} open`, kid.status !== "owned" && THING_STATUS[kid.status]].filter(Boolean).join(" · ");
  };
  return (
    <section className={styles.connections}>
      <div className={styles.head}><Label>Connections</Label><Button kind="text" icon="add_link" onClick={() => openDialog("thing-connect", { thing })}>Connect</Button></div>
      {parent && <ConnectionGroup title="Inside">{row(parent, kindOf(parent).name)}</ConnectionGroup>}
      {kids.length > 0 && <ConnectionGroup title={`Holds ${kids.length}`}>{kids.map((kid) => row(kid, about(kid)))}</ConnectionGroup>}
      {ties.map((g) => <ConnectionGroup key={g.name} title={g.name}>{g.ties.map(({ tie, other }) => row(other, kindOf(other).name, () => removeTie(tie)))}</ConnectionGroup>)}
      {!parent && !kids.length && !ties.length && <Help small>Say where it is, what's inside it, what it connects via, which groups it's in, or who has borrowed it.</Help>}
    </section>
  );
}
