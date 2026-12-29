/* TemplatesCard (organism)
   For: the templates in Settings: rename one, change the day of each task in it, make tasks from it, or delete it.
   Remember: templates are made from a task (Save as template under More details); days count from the start day chosen when it's used. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { TextField } from "../atoms/TextField";
import { openDialog } from "../state/dialogs";
import { useStore } from "../state/store";
import { dayWords, removeTemplate, renameTemplate, setOffset, templateRows, templates } from "../state/templates";
import { SettingsCard } from "./SettingsCard";
import styles from "./TemplatesCard.module.css";

export function TemplatesCard() {
  useStore();
  const all = templates();
  return (
    <SettingsCard name="templates" title="Templates" summary={all.length ? `${all.length} template${all.length === 1 ? "" : "s"}` : "None yet"}>
      <Help>A template is a task and its subtasks, ready to make again. Make one from a task with Save as template under More details.
        Each task's day counts from the start day you choose: negative is before it, blank leaves it unplanned.</Help>
      {all.map((t) => (
        <section key={t.id} className={styles.template} aria-label={t.name}>
          <TextField label="Name" value={t.name} onDone={(name) => { if (name.trim() && name !== t.name) renameTemplate(t, name); }} />
          <ul className={styles.rows}>
            {templateRows(t, "").map((r) => (
              <li key={r.key} style={{ paddingInlineStart: `calc(var(--sp-20) * ${r.depth})` }}>
                <span className={styles.title}>{r.title}</span>
                <span className={styles.days}>
                  <TextField label={`Days from the start for ${r.title}`} size="dense" type="number" value={r.offset === null ? "" : String(r.offset)}
                    onDone={(days) => setOffset(t, r.key, days)} />
                  <small>{dayWords(r.offset)}</small>
                </span>
              </li>
            ))}
          </ul>
          <div className={styles.buttons}>
            <Button kind="tonal" icon="add" onClick={() => openDialog("use-template", { id: t.id })}>Make tasks</Button>
            <Button kind="text" icon="delete" onClick={() => { if (confirm(`Delete the ${t.name} template? Tasks already made from it stay.`)) removeTemplate(t); }}>Delete</Button>
          </div>
        </section>
      ))}
    </SettingsCard>
  );
}
