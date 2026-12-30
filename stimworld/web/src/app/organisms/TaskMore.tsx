/* TaskMore (organism)
   For: the folded end of a task's sheet: its reminder, whether it goes to your phone, link, what Asana says, and where it came from.
   Remember: it stays open from one task to the next, until it's folded away. */
import { Button } from "../atoms/Button";
import { Switch } from "../atoms/Switch";
import { TextField } from "../atoms/TextField";
import { Fold } from "../molecules/Fold";
import { duration } from "../state/dates";
import { edit, saveNow, valueOf } from "../state/edits";
import { changed, useStore } from "../state/store";
import { asanaFields, taskStory } from "../state/task-story";
import { saveAsTemplate } from "../state/templates";
import type { Item } from "../state/types";
import styles from "./TaskMore.module.css";

export function TaskMore({ item }: { item: Item }) {
  const { ui } = useStore();
  const remind = valueOf(item, "remind_at"), link = valueOf(item, "link"), logged = duration(item.seconds), fields = asanaFields(item);
  const hint = [
    remind && `reminder ${new Date(remind).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}`,
    item.phone && "to my phone", link && item.source === "local" && "link", logged && `${logged} logged`,
    item.source === "asana" ? "Asana fields" : item.kind === "email" && "email",
  ].filter(Boolean).join(", ");
  return (
    <Fold title="More details" hint={hint} open={Boolean(ui.moreOpen)} onToggle={(open) => { ui.moreOpen = open; changed(); }}>
      <TextField label="Remind me on my phone at" type="datetime-local" value={remind?.slice(0, 16) ?? ""} onText={(at) => edit(item, { remind_at: at || null })} />
      <Switch label="Send to my phone" on={Boolean(valueOf(item, "phone"))} onChange={(phone) => { edit(item, { phone }); saveNow(item.id); }} />
      <TextField label="Link" type="url" placeholder="https://" value={link ?? ""} onText={(to) => edit(item, { link: to || null })} onBlur={() => saveNow(item.id)} />
      {fields.length > 0 && (
        <dl className={styles.fields} aria-label="From Asana">{fields.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      )}
      <div><Button kind="text" icon="content_copy" onClick={() => saveAsTemplate(item)}>Save as template</Button></div>
      <div className={styles.story}>{taskStory(item).map((line) => <div key={line}>{line}</div>)}</div>
    </Fold>
  );
}
