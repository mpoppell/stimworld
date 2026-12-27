/* Inbox (page)
   For: new work from Asana, Gmail and Home Assistant, decided one at a time on a card, or scanned as a list.
   Remember: it shows the first undecided task; deciding it moves on by itself. Opening one from the list counts as seeing it (state/inbox). */
import { Segments } from "../atoms/Segments";
import { PageHead } from "../molecules/PageHead";
import { TaskList } from "../organisms/TaskList";
import { TriageCard } from "../organisms/TriageCard";
import { decide, inboxTasks } from "../state/inbox";
import { saved } from "../state/saved";
import { changed, useStore } from "../state/store";
import { completeTask } from "../state/tasks";
import styles from "./Inbox.module.css";

const AS = [{ value: "card", text: "One at a time", icon: "view_agenda" }, { value: "list", text: "List", icon: "list" }];

export function Inbox() {
  const { ui } = useStore();
  ui.inboxAs ??= saved.get("sw-inbox-as", "card");
  const tasks = inboxTasks(), first = tasks[0];
  const showAs = (as: string) => { ui.inboxAs = as; saved.set("sw-inbox-as", as); changed(); };
  return (
    <div className={styles.page}>
      <PageHead title="Inbox" note={tasks.length ? `${tasks.length} new` : undefined}>
        <Segments label="Show" size="small" value={ui.inboxAs} onPick={showAs} choices={AS} />
      </PageHead>
      {!first && <p className={styles.empty}>Nothing new. Tasks that arrive from Asana, Gmail and Home Assistant wait here until you decide them.</p>}
      {first && ui.inboxAs === "card" && (
        <TriageCard key={first.id} item={first} place={`1 of ${tasks.length}`}
          onDecide={(choice, day) => (choice === "done" ? completeTask(first) : decide(first, choice, day))} />
      )}
      {first && ui.inboxAs === "list" && <TaskList tasks={tasks} noTimer />}
    </div>
  );
}
