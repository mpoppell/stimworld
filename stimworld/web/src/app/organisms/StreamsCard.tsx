/* StreamsCard (organism)
   For: naming, colouring, ordering and archiving streams, linking them to to-do lists, and adding more.
   Remember: archiving a stream keeps its tasks. Nothing here deletes one. */
import { type FormEvent, useState } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { IconButton } from "../atoms/IconButton";
import { SectionTitle } from "../atoms/SectionTitle";
import { SelectField } from "../atoms/SelectField";
import { Swatch } from "../atoms/Swatch";
import { TextField } from "../atoms/TextField";
import { FormGrid } from "../molecules/FormGrid";
import { act } from "../state/api";
import { moved } from "../state/asana-rules";
import { type Choice, label } from "../state/names";
import { entityOptions, haOptions, saveSettings, streamOptions } from "../state/settings";
import { useStore } from "../state/store";
import type { Stream } from "../state/types";
import { SettingsCard } from "./SettingsCard";
import styles from "./StreamsCard.module.css";

const SIDES: Choice[] = [["home", "Home"], ["work", "Work"]];

export function StreamsCard() {
  const { S } = useStore();
  const count = (side: string) => S.streams.filter((s) => !s.archived && s.context === side).length;
  return (
    <SettingsCard name="streams" title="Streams" summary={`${count("home")} Home, ${count("work")} Work`}>
      <Help>Streams group your tasks. Each belongs to Home or Work, and a task can sit in several. Link a stream to a Home Assistant to-do list to keep the two in step.</Help>
      {SIDES.map(([side, text]) => {
        const all = S.streams.filter((s) => s.context === side), live = all.filter((s) => !s.archived);
        return <div key={side}><SectionTitle inCard>{text}</SectionTitle>{all.map((s) => <StreamLine key={s.id} stream={s} live={live} />)}</div>;
      })}
      <AddStream />
      <FormGrid>
        {SIDES.map(([side]) => (
          <SelectField key={side} label={`New ${label(side)} tasks go to`} value={S.settings.default_stream[side]} options={streamOptions(side)} onPick={(key) => saveSettings({ default_stream: { [side]: key } })} />
        ))}
      </FormGrid>
    </SettingsCard>
  );
}

/** One stream. `live` is every stream on its side that isn't archived, in order. */
function StreamLine({ stream: s, live }: { stream: Stream; live: Stream[] }) {
  const save = (changes: Partial<Omit<Stream, "archived">> & { archived?: boolean }, said?: string) => act("PATCH", `api/streams/${s.id}`, changes, said);
  const at = live.indexOf(s), move = (to: number) => { act("POST", "api/streams/order", { ids: moved(live.map((x) => x.id), at, to) }); };
  return (
    <div className={`${styles.line} ${s.archived ? styles.archived : ""}`}>
      <Swatch label={`${s.name} colour`} colour={s.color} onPick={(color) => save({ color })} />
      <TextField label="Name" size="dense" value={s.name} onDone={(name) => save({ name }, "Renamed")} />
      <SelectField label="Side" size="dense" value={s.context} options={SIDES} onPick={(side) => save({ context: side as Stream["context"] })} />
      <SelectField label="To-do list" size="dense" value={s.todo_entity ?? ""} options={entityOptions(haOptions().todo, "None")}
        onPick={(list) => save({ todo_entity: list || null }, list ? "Linked. Syncing now." : "Unlinked")} />
      <div className={styles.buttons}>
        {s.archived ? <Button kind="text" onClick={() => save({ archived: false })}>Restore</Button> : (
          <>
            <IconButton icon="arrow_upward" label={`Move ${s.name} up`} disabled={at <= 0} onClick={() => move(at - 1)} />
            <IconButton icon="arrow_downward" label={`Move ${s.name} down`} disabled={at >= live.length - 1} onClick={() => move(at + 1)} />
            <IconButton icon="archive" label={`Archive ${s.name}`} onClick={() => save({ archived: true }, `Archived ${s.name}`)} />
          </>
        )}
      </div>
    </div>
  );
}

function AddStream() {
  const [name, setName] = useState(""), [side, setSide] = useState("home");
  const add = async (e: FormEvent) => {
    e.preventDefault();
    await act("POST", "api/streams", { name, context: side }, `Added ${name}`);
    setName("");
  };
  return (
    <form className={styles.add} onSubmit={add}>
      <TextField label="New stream" size="dense" value={name} onText={setName} />
      <SelectField label="Side" size="dense" value={side} options={SIDES} onPick={setSide} />
      <Button kind="tonal" icon="add" type="submit">Add stream</Button>
    </form>
  );
}
