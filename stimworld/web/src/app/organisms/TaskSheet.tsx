/* TaskSheet (organism)
   For: the open task: everything about it, and changing it.
   Remember: edits save by themselves (state/edits), except the ones for Asana, which wait for Sync (state/to-send). An Assigned account gets only what it may change: finishing, planning, markers and notes.
   The sections' order and when each shows come from the layout (state/task-layout); Arrange (the view_agenda button) changes it. */
import { Fragment, type ReactNode, useState } from "react";
import { Button } from "../atoms/Button";
import { Chip } from "../atoms/Chip";
import { Help } from "../atoms/Help";
import { IconButton } from "../atoms/IconButton";
import { Label } from "../atoms/Label";
import { Segments } from "../atoms/Segments";
import { SyncLabel } from "../atoms/SyncLabel";
import { TextField } from "../atoms/TextField";
import { Fold } from "../molecules/Fold";
import { SideSheet } from "../molecules/SideSheet";
import { SyncsLine } from "../molecules/SyncsLine";
import { canChange, full } from "../state/access";
import { act } from "../state/api";
import { addDays, todayIso } from "../state/dates";
import { openDialog } from "../state/dialogs";
import { edit, forgetEdits, saveNote, saveNow, valueOf } from "../state/edits";
import { filesFor } from "../state/files";
import { safeHref, windowFor } from "../state/links";
import { IMPORTANCE, MARKERS, SOURCE_NAMES } from "../state/names";
import { useIsPhone } from "../state/screen";
import { closeSheet, setSheetFull } from "../state/sheet";
import { useStore } from "../state/store";
import { completeTask, restoreTask } from "../state/tasks";
import { isTiming, startTimer } from "../state/timer";
import { holdEdit, sendEdits, sendsTo, timesSent, TITLE, waitingFor, waitingText } from "../state/to-send";
import { canRepeat } from "../state/repeat";
import { hasOwnLayout, layoutNow, placeSections, SECTION_NAMES, type SectionKey, startArranging } from "../state/task-layout";
import type { Item } from "../state/types";
import { AccessFields } from "./AccessFields";
import { ArrangeSections } from "./ArrangeSections";
import { Checklist } from "./Checklist";
import { TaskFields } from "./TaskFields";
import { taskFieldDefs } from "../state/task-fields";
import { RepeatField } from "./RepeatField";
import { AsanaNote } from "./AsanaNote";
import { Files } from "./Files";
import { StreamPicker } from "./StreamPicker";
import { TaskConnections } from "./TaskConnections";
import { TaskMore } from "./TaskMore";
import styles from "./TaskSheet.module.css";

export function TaskSheet({ item }: { item: Item }) {
  const { S, ui } = useStore();
  const phone = useIsPhone(), open = item.status === "open";
  const app = item.link_app ?? SOURCE_NAMES[item.source];
  const link = safeHref(item.link);  // an unsafe old link gets no button that does nothing
  const original = link && (
    <IconButton icon={item.kind === "email" ? "mail" : "open_in_new"} label={app ? `Open in ${app}` : "Open link"} href={link} target={windowFor(link)} />
  );
  const all = full(), mine = canChange(item);
  const buttons = <TaskButtons item={item} phone={phone} mine={mine} all={all} />;
  const [more, setMore] = useState(false);
  // Each section this account has, by its key; the layout says their order and when each shows (state/task-layout).
  const parts: Partial<Record<SectionKey, ReactNode>> = {
    ...(mine && { notes: <>{<Notes item={item} />}{all && item.source_notes?.map((note) => <AsanaNote key={`${note.name} ${timesSent(item.id)}`} item={item} note={note} />)}</> }),
    ...(mine && { checklist: <div className={styles.group}><Checklist item={item} /></div> }),
    ...(mine && (all || taskFieldDefs().length > 0) && { fields: <div className={styles.group}><TaskFields item={item} manage={all} /></div> }),
    ...(all && { streams: <StreamPicker item={item} /> }),
    ...(all && { importance: (
      <div className={styles.group}>
        <Label>Importance</Label>
        <span className={styles.importance}>
          <Segments label="Importance" choices={IMPORTANCE.map(([value, text]) => ({ value, text }))} value={valueOf(item, "importance")}
            onPick={(value) => edit(item, { importance: value as Item["importance"] })} />
        </span>
      </div>) }),
    planned: <Planned item={item} />,
    ...(all && canRepeat(item) && { repeat: <div className={styles.group}><RepeatField item={item} /></div> }),
    connections: all ? <TaskConnections item={item} /> : <TaskConnections item={item} readOnly connect={mine} />,
    ...(all && (S.register.files_ready || filesFor(`task:${item.id}`).length > 0) && { files: <div className={styles.group}><Label>Files</Label><Files owner={`task:${item.id}`} title={item.title} /></div> }),
    ...(all && { access: <AccessFields kind="task" id={item.id} title={item.title} assigned={item.assigned ?? []} health={Boolean(item.health)} /> }),
    ...(all && { more: <TaskMore item={item} /> }),
  };
  const { shown, tucked } = placeSections(item, layoutNow(), Object.keys(parts) as SectionKey[]);
  const arrange = mine && !ui.arranging && <IconButton icon="view_agenda" label="Arrange the task view" onClick={startArranging} />;
  return (
    <SideSheet title={open ? "Task" : "Completed task"} of={`task:${item.id}`} actions={<>{arrange}{original}</>} full={Boolean(ui.sheetFull)} onFull={setSheetFull} onClose={closeSheet}>
      {!phone && buttons}
      <div key={item.id} className={styles.body}>
        {all ? <Title item={item} /> : <h2 className={styles.plain}>{item.title}</h2>}
        {phone && buttons}
        {ui.arranging ? <ArrangeSections forEveryone={all} ownLayout={hasOwnLayout()} /> : <>
        {shown.map((key) => <Fragment key={key}>{parts[key]}</Fragment>)}
        {tucked.length > 0 && (
          <Fold title="More sections" hint={tucked.map((key) => SECTION_NAMES[key].replace(/ \(.*\)$/, "")).join(", ")} open={more} onToggle={setMore}>
            <div className={styles.body}>{tucked.map((key) => <Fragment key={key}>{parts[key]}</Fragment>)}</div>
          </Fold>
        )}
        </>}
        <SaveLine item={item} />
        {all && <div className={styles.foot}>
          {open ? <Button kind="text" icon="archive" onClick={() => act("POST", `api/items/${item.id}/archive`, undefined, `Archived ${item.title}`)}>Archive</Button> : <span />}
          <Button kind="danger" icon="delete" onClick={() => act("POST", `api/items/${item.id}/delete`, undefined, `Deleted ${item.title}`).then(() => { forgetEdits(item.id); closeSheet(); })}>Delete</Button>
        </div>}
      </div>
    </SideSheet>
  );
}

/** What you'd do to it most: finish it, time it, plan it, mark it. */
function TaskButtons({ item, phone, mine, all }: { item: Item; phone: boolean; mine: boolean; all: boolean }) {
  const open = item.status === "open", timing = isTiming(item) && all;
  if (!mine) return null;
  return (
    <>
      <div className={styles.buttons}>
        {open ? <Button kind="filled" icon="check" onClick={() => completeTask(item)}>Complete</Button> : <Button kind="filled" icon="undo" onClick={() => restoreTask(item)}>Restore</Button>}
        {open && all && !timing && <Button kind="tonal" icon="play_arrow" onClick={() => startTimer("pomodoro", item.id)}>Pomodoro</Button>}
        {open && phone && <Button kind="outlined" icon="schedule" onClick={() => openDialog("when", { item })}>Plan</Button>}
        {open && all && !timing && !phone && <Button kind="outlined" icon="timer" onClick={() => startTimer("timer", item.id)}>Timer</Button>}
        {timing && <Button kind="tonal" icon="stop" onClick={() => act("POST", "api/timer/stop", undefined, "Timer stopped")}>Stop timer</Button>}
      </div>
      <div className={styles.markers}>
        {MARKERS.map(([name, text, icon]) => {
          const on = Boolean(item[name as keyof Item]);
          return <Chip key={name} marker={name} icon={icon} pressed={on} disabled={!open} onClick={() => act("POST", `api/items/${item.id}/markers`, { [name]: !on })}>{text}</Chip>;
        })}
      </div>
    </>
  );
}

/** Whether a field goes to Home Assistant as it's edited. */
const goesAcross = (item: Item, field: string) => item.syncs?.some((s) => s.how === "auto" && s.fields.includes(field));

function Title({ item }: { item: Item }) {
  const app = item.syncs?.find((s) => s.how === "manual" && s.fields.includes("title"))?.app;
  const waiting = app && waitingText(item.id, app, TITLE);
  return (
    <div className={styles.title}>
      {app ? <TextField label={<SyncLabel text="Title" app={app} />} size="big" maxLength={300} value={waiting ?? item.title} pending={waiting !== undefined} onText={(text) => holdEdit(item, app, TITLE, text, item.title)} />
        : <TextField label={goesAcross(item, "title") ? <SyncLabel text="Title" /> : "Title"} size="big" maxLength={300} value={valueOf(item, "title")} onText={(title) => edit(item, { title })} onBlur={() => saveNow(item.id)} />}
      <SyncsLine syncs={item.syncs ?? []} />
    </div>
  );
}

function Notes({ item }: { item: Item }) {
  return <TextField label={goesAcross(item, "description") ? <SyncLabel text="Notes" /> : "Notes"} rows={4} value={valueOf(item, "description") ?? ""} onText={(description) => edit(item, { description })} onBlur={() => saveNow(item.id)} />;
}

function Planned({ item }: { item: Item }) {
  const day = valueOf(item, "planned_day"), today = todayIso(), tomorrow = addDays(today, 1);
  const plan = (planned_day: string | null) => edit(item, { planned_day });
  return (
    <div className={styles.group}>
      <TextField label="Planned for" type="date" value={day ?? ""} onText={(picked) => plan(picked || null)} />
      <div className={styles.chips}>
        <Chip pressed={day === today} onClick={() => plan(today)}>Today</Chip>
        <Chip pressed={day === tomorrow} onClick={() => plan(tomorrow)}>Tomorrow</Chip>
        {day && <Chip onClick={() => plan(null)}>Clear</Chip>}
      </div>
    </div>
  );
}

function SaveLine({ item }: { item: Item }) {
  const apps = sendsTo(item).join(" and "), waiting = waitingFor(item.id).length > 0;
  return (
    <div className={styles.save}>
      {apps && <Button kind="filled" icon="sync" disabled={!waiting} title="Ctrl+S" onClick={() => sendEdits(item.id)}>Sync to {apps}</Button>}
      {apps && <Help small>{waiting ? "Ctrl+S syncs" : `Nothing waiting for ${apps}`}</Help>}
      <span className={styles.status} role="status"><Help small>{saveNote(item)}</Help></span>
    </div>
  );
}
