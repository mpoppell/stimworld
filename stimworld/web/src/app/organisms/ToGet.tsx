/* ToGet (organism)
   For: a task's list of things to get, ticked off one by one, such as on a trip to the shops.
   Remember: ticking the last one doesn't finish the task. It offers to. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { Checkbox } from "../atoms/Checkbox";
import { ConnectionGroup } from "../molecules/ConnectionGroup";
import { ConnectionRow } from "../molecules/ConnectionRow";
import { act } from "../state/api";
import type { ToGetEntry } from "../state/connect";
import { useIsPhone } from "../state/screen";
import { completeTask } from "../state/tasks";
import type { Item } from "../state/types";
import styles from "./ToGet.module.css";

export function ToGet({ item }: { item: Item }) {
  const list = item.to_get as ToGetEntry[], phone = useIsPhone();
  const [saving, setSaving] = useState<Record<number, boolean>>({});  // ticks show at once, before the server has them
  const isGot = (e: ToGetEntry) => saving[e.connection] ?? e.ticked;
  const tick = async ({ connection, other }: ToGetEntry, got: boolean) => {
    setSaving((now) => ({ ...now, [connection]: got }));
    try { await act("PATCH", `api/connections/${connection}`, { ticked: got }, got ? `Got ${other.title}` : `${other.title} is back on the list`); }
    finally { setSaving(({ [connection]: _, ...rest }) => rest); }
  };
  const done = item.all_got && item.status === "open" && (
    <div className={styles.done}><span>All got. Complete the trip?</span><Button kind="filled" icon="check" onClick={() => completeTask(item)}>Complete the trip</Button></div>
  );
  return (
    <ConnectionGroup title={`To get, ${list.filter(isGot).length} of ${list.length}`} after={done}>
      {list.map((e) => (
        <ConnectionRow key={e.connection} title={e.other.title} note={e.other.sub} done={isGot(e)} onOpen={() => { tick(e, !isGot(e)); }}
          lead={<Checkbox label={`Got ${e.other.title}`} size={phone ? "big" : "normal"} checked={isGot(e)} onChange={(got) => { tick(e, got); }} />} removeLabel={`Take ${e.other.title} off the list`}
          onRemove={() => { act("DELETE", `api/connections/${e.connection}`, undefined, `${e.other.title} is off the list`); }} />
      ))}
    </ConnectionGroup>
  );
}
