/* ThingConnect (organism)
   For: connecting a place or thing to a task, or to another place or thing: choose how, then find it or add it.
   Remember: the ways to connect, and what each finds, are in state/thing-connect. */
import { useState } from "react";
import { Chip } from "../atoms/Chip";
import { Help } from "../atoms/Help";
import { TextField } from "../atoms/TextField";
import { Dialog } from "../molecules/Dialog";
import { PickList } from "../molecules/PickList";
import { closeAfter, closeDialog, type DialogProps } from "../state/dialogs";
import { useStore } from "../state/store";
import { THING_WAYS, thingPicks } from "../state/thing-connect";
import styles from "./ThingConnect.module.css";

export function ThingConnect({ thing }: DialogProps["thing-connect"]) {
  useStore();
  const [way, setWay] = useState(THING_WAYS[0]), [search, setSearch] = useState("");
  const picks = thingPicks(thing, way.id, search).map(({ run, ...pick }) => ({ ...pick, onPick: () => { closeAfter(run()).catch(() => {}); } }));
  return (
    <Dialog title={`Connect ${thing.name}`} onClose={closeDialog}>
      <div className={styles.ways} role="group" aria-label="How they're connected">
        {THING_WAYS.map((w) => <Chip key={w.id} pressed={w === way} onClick={() => setWay(w)}>{w.text}</Chip>)}
      </div>
      <Help>{way.help(thing.name)}</Help>
      <TextField label={way.search} type="search" data-focus value={search} onText={setSearch}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); picks[0]?.onPick(); } }} />
      <PickList label={way.search.replace("Search ", "")} picks={picks} empty={search.trim() ? "Nothing matches." : "Nothing to choose yet."} />
    </Dialog>
  );
}
