/* ThingSheet (organism)
   For: an open place or thing: its tasks, connections, files and details, and changing them.
   Remember: each field saves as you leave it. Adding a new one is in AddThing. readOnly shows it to look at only. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { IconButton } from "../atoms/IconButton";
import { Label } from "../atoms/Label";
import { SelectField } from "../atoms/SelectField";
import { TextField } from "../atoms/TextField";
import { AddField } from "../molecules/AddField";
import { FactList } from "../molecules/FactList";
import { SideSheet } from "../molecules/SideSheet";
import { act } from "../state/api";
import { AccessFields } from "./AccessFields";
import { openDialog, revealThing } from "../state/dialogs";
import { useIsPhone } from "../state/screen";
import { closeSheet, setSheetFull } from "../state/sheet";
import { useStore } from "../state/store";
import { addTaskAt } from "../state/thing-connect";
import { kindInside, kindOf, tasksAt, THING_KINDS, THING_STATUS, thingPath } from "../state/things";
import type { Thing } from "../state/types";
import { Files } from "./Files";
import { TaskList } from "./TaskList";
import { ThingConnections } from "./ThingConnections";
import { PinnedFields, ThingFields } from "./ThingFields";
import styles from "./ThingSheet.module.css";

export type ThingSheetProps = { thing: Thing; readOnly?: boolean };  // readOnly: to look at, for Assigned accounts

export function ThingSheet({ thing: t, readOnly }: ThingSheetProps) {
  const { ui } = useStore();
  const phone = useIsPhone();
  const here = tasksAt(t.id), open = here.filter((i) => i.status === "open"), done = here.filter((i) => i.status !== "open");
  const deeper = tasksAt(t.id, true).filter((i) => i.status === "open" && i.thing_id !== t.id).length, all = open.length + deeper;
  const save = (change: Partial<Thing>) => act("PATCH", `api/things/${t.id}`, change);
  const remove = async () => {
    if (!confirm(`Remove ${t.name}? What's inside it moves up a level, and its tasks stay.`)) return;
    await act("DELETE", `api/things/${t.id}`, undefined, `Removed ${t.name}`);
    closeSheet();
  };
  const buttons = (
    <div className={styles.buttons}>
      <Button kind="filled" icon="add_link" onClick={() => openDialog("thing-connect", { thing: t })}>Connect</Button>
      <Button kind="tonal" icon="add" onClick={() => openDialog("add-thing", { inside: t.id, kind: kindInside(t.kind) })}>Add inside</Button>
    </div>
  );
  const where = [t.parent_id ? `In ${thingPath(t.parent_id).slice(-3).join(" › ")}` : "Top level", all > 0 && `${all} open task${all === 1 ? "" : "s"}`].filter(Boolean).join(" · ");
  if (readOnly) return (
    <SideSheet title={kindOf(t).name} of={`thing:${t.id}`} full={Boolean(ui.sheetFull)} onFull={setSheetFull} onClose={closeSheet}>
      <div key={t.id} className={styles.body}>
        <div className={styles.title}><h2 className={styles.name}>{t.name}</h2><Help small>{where}</Help></div>
        <FactList facts={[{ name: "Kind", value: kindOf(t).name }, { name: "Status", value: THING_STATUS[t.status] ?? t.status }]} />
        {here.length > 0 && <div className={styles.group}><Label>{`Tasks, ${open.length} open`}</Label><TaskList tasks={[...open, ...done]} /></div>}
      </div>
    </SideSheet>
  );
  return (
    <SideSheet title={kindOf(t).name} of={`thing:${t.id}`} full={Boolean(ui.sheetFull)} onFull={setSheetFull} onClose={closeSheet}
      actions={<IconButton icon="account_tree" label="Show in Blueprint" onClick={() => { closeSheet(); revealThing(t.id); }} />}>
      {!phone && buttons}
      <div key={t.id} className={styles.body}>
        <div className={styles.title}>
          <TextField label="Name" size="big" maxLength={200} value={t.name} onDone={(name) => (name.trim() ? save({ name }) : undefined)} />
          <Help small>{where}</Help>
        </div>
        {phone && buttons}
        <div className={styles.two}>
          <SelectField label="Kind" value={t.kind} options={Object.entries(THING_KINDS).map(([kind, { name }]) => [kind, name] as const)} onPick={(kind) => save({ kind })} />
          <SelectField label="Status" value={t.status} options={Object.entries(THING_STATUS)} onPick={(status) => save({ status })} />
        </div>
        <PinnedFields thing={t} />
        <div className={styles.group}>
          <Label>{open.length ? `Tasks, ${open.length} open` : "Tasks"}</Label>
          {here.length > 0 && <TaskList tasks={[...open, ...done]} />}
          <AddField label={`Add a task for ${t.name}`} onAdd={(title) => addTaskAt(t, title)} />
          {deeper > 0 && <Help small>{deeper} more open inside it. Open the places and things below to see them.</Help>}
        </div>
        <ThingConnections thing={t} />
        <div className={styles.group}><Label>Files</Label><Files owner={`thing:${t.id}`} title={t.name} /></div>
        <AccessFields kind="thing" id={t.id} title={t.name} assigned={t.assigned ?? []} health={Boolean(t.health)} />
        <ThingFields thing={t} />
        <div className={styles.foot}><Button kind="danger" icon="delete" onClick={remove}>Delete</Button></div>
      </div>
    </SideSheet>
  );
}
