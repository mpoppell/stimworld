/* StreamPicker (organism)
   For: which streams a task is in, and which is its main one.
   Remember: what a press does is in state/task-streams. On a phone it only shows the chosen ones until you press Change. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { Chip } from "../atoms/Chip";
import { Icon } from "../atoms/Icon";
import { Label } from "../atoms/Label";
import { Tag } from "../atoms/Tag";
import { edit, valueOf } from "../state/edits";
import { streamById } from "../state/filters";
import { label } from "../state/names";
import { useIsPhone } from "../state/screen";
import { useStore } from "../state/store";
import { pressStream } from "../state/task-streams";
import type { Item } from "../state/types";
import styles from "./StreamPicker.module.css";

export function StreamPicker({ item }: { item: Item }) {
  const { S } = useStore();
  const [all, setAll] = useState(false);
  const phone = useIsPhone();
  const now = { streams: valueOf(item, "streams"), primary_stream_id: valueOf(item, "primary_stream_id") };
  const several = now.streams.length > 1, main = now.primary_stream_id;
  if (phone && !all) {
    return (
      <div className={styles.picker}>
        <Label>Streams</Label>
        <div className={styles.chips}>
          {now.streams.map(streamById).map((s) => s && <Tag key={s.id} colour={s.color}>{s.name}{several && s.id === main ? " (main)" : ""}</Tag>)}
          <Button kind="text" icon="edit" onClick={() => setAll(true)}>Change</Button>
        </div>
      </div>
    );
  }
  return (
    <div className={styles.picker}>
      <Label>Streams</Label>
      {["home", "work"].map((context) => (
        <div key={context} className={styles.side}>
          <Label small>{label(context)}</Label>
          <div className={styles.chips}>
            {S.streams.filter((s) => s.context === context && !s.archived).map((s) => {
              const on = now.streams.includes(s.id);
              return (
                <Chip key={s.id} pressed={on} dot={s.color} onClick={() => edit(item, pressStream(now, s.id))}
                  title={!on ? undefined : s.id === main ? "Main stream. Tap again to remove." : "Tap again to make this the main stream"}
                  trail={several && s.id === main && <span className={styles.main}><Icon name="star" size={18} /></span>}>{s.name}</Chip>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
