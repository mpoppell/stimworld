/* QuickAdd (organism)
   For: typing a new task, with a preview of the stream, day and importance it understood.
   Remember: what's typed is in state/quick, so other buttons can start it off with a stream's name. */
import { useEffect, useState } from "react";
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import { Segments } from "../atoms/Segments";
import { Tag } from "../atoms/Tag";
import { full } from "../state/access";
import { api } from "../state/api";
import { openDialog } from "../state/dialogs";
import { templates } from "../state/templates";
import { dayName } from "../state/dates";
import { IMPORTANCE } from "../state/names";
import { addQuick, boxes, quickContext, setQuick, useQuick } from "../state/quick";
import { saved } from "../state/saved";
import { changed, S, useStore } from "../state/store";
import styles from "./QuickAdd.module.css";

type Preview = { text: string; colour?: string }[];

/** What the server makes of the words so far, a moment after typing stops. */
function usePreview(text: string, context: string): Preview {
  const [preview, setPreview] = useState<Preview>([]);
  useEffect(() => {
    let old = false;
    const wait = setTimeout(async () => {
      if (!text.trim()) { setPreview([]); return; }
      try {
        const p = await api("POST", "api/quick-add/preview", { text, context });
        if (old) return;
        const keys: string[] = p.streams.length ? p.streams : [S.settings.default_stream[context]];
        const streams = keys.flatMap((key) => S.streams.find((s) => s.key === key) ?? []).map((s) => ({ text: s.name, colour: s.color }));
        const words = [
          p.importance !== "normal" && IMPORTANCE.find(([value]) => value === p.importance)?.[1],
          p.planned_day && dayName(p.planned_day),
          p.parent && (p.parent.new ? `Subtask of a new task, ${p.parent.title}` : `Subtask of ${p.parent.title}`),
        ].filter(Boolean);
        setPreview([...streams, ...words.map((word: string) => ({ text: word }))]);
      } catch { /* the preview is only a help */ }
    }, 150);
    return () => { old = true; clearTimeout(wait); };
  }, [text, context]);
  return preview;
}

export function QuickAdd() {
  const { S, ui } = useStore();
  const { text } = useQuick();
  const preview = usePreview(text, quickContext());
  return (
    <form className={styles.form} autoComplete="off" onSubmit={(e) => { e.preventDefault(); addQuick(); }}
      onBlur={(e) => {
        const form = e.currentTarget;  // on a phone it folds away once it's empty and you've moved on
        setTimeout(() => { if (!boxes.add?.value && !form.contains(document.activeElement)) setQuick({ open: false }); }, 200);
      }}>
      {S.context.context === "both" && (
        <div className={styles.context}>
          <Segments label="Add to" size="small" value={ui.quickCtx} choices={[{ value: "home", text: "Home" }, { value: "work", text: "Work" }]}
            onPick={(context) => { ui.quickCtx = context; saved.set("sw.quickCtx", context); changed(); }} />
        </div>
      )}
      <div className={styles.field}>
        <span className={styles.lead}><Icon name="add" /></span>
        <input id="quick-input" ref={(input) => { boxes.add = input; }} value={text} onChange={(e) => setQuick({ text: e.target.value })}
          placeholder=" " maxLength={300} aria-describedby="quick-help" />
        <label htmlFor="quick-input">Add a task</label>
        <span className={styles.trail}>
          {full() && templates().length > 0 && <IconButton icon="content_copy" label="Make from a template" onClick={() => openDialog("use-template", {})} />}
          <IconButton type="submit" icon="arrow_upward" label="Add" />
        </span>
      </div>
      <div className={styles.preview} aria-live="polite">{preview.map((p) => <Tag key={p.text} colour={p.colour}>{p.text}</Tag>)}</div>
      <div id="quick-help" className="sr">
        Use #stream, ! for high, and today, tomorrow or a weekday at the end. End with &gt; and a task name to make it a subtask of that task.
      </div>
    </form>
  );
}
